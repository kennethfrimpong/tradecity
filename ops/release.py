"""Operator-triggered deployment for the existing TradeCity stack on onerun."""
import argparse
import datetime
import fcntl
import json
import os
from pathlib import Path
import re
import subprocess as sp
import tempfile
import time
from urllib.request import urlopen
import web

ROOT = Path('/opt/tradecity')
LIVE = ROOT/'releases/5d0a0ee/dist'
API = 'tradecity-preview-api-1'
DB = 'tradecity-preview-db-1'
ROOM = 'tradecity-rooms'
require = web.require


def docker(*args):
    sp.run(['docker', *args], check=True, stdout=sp.DEVNULL)


def inspect(name):
    return json.loads(sp.check_output(['docker', 'inspect', name]))[0]


def health():
    with urlopen('http://127.0.0.1:2567/health', timeout=3) as response:
        status = json.load(response)
    require(status.get('ok') and status['workers'] == 3 and abs(time.time()*1000-status['at'])<5000,
            'Room workers are not ready')
    return status


def idle():
    for i in range(2):
        state = health()
        a = state.get('admission', {})
        # Operator opt-in applies only to this exact deployment. Never
        # interrupt a queue, another room, a held seat or a later release.
        testing = (os.getenv('TRADECITY_TEST_RELEASE') == Path.cwd().name
                   and state.get('rooms') == 1 and state['players'] in (1, 2)
                   and a.get('occupied') == state['players'])
        require((testing or (not state['players'] and not a.get('occupied')))
                and not a.get('waiting') and not a.get('held'),
                'Players present. Postpone this release.')
        if not i:
            time.sleep(1.2)


def wait_ready(test):
    for _ in range(65):
        try:
            if test():
                return
        except (OSError, RuntimeError, ValueError, sp.CalledProcessError):
            pass
        time.sleep(1)
    raise RuntimeError('Readiness timeout')


def backup():
    base = ROOT/'backups'
    base.mkdir(mode=0o700, exist_ok=True)
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d-%H%M%S-%f')
    working = base/('.pending-'+stamp)
    working.mkdir(mode=0o700)
    dump = working/'database.dump'
    with dump.open('xb') as out:
        sp.run(['docker','exec',DB,'sh','-ec','pg_dump -Fc -U "$POSTGRES_USER" -d "$POSTGRES_DB"'],
               stdout=out, check=True)
    with dump.open('rb') as data:
        sp.run(['docker','exec','-i',DB,'pg_restore','-l'],stdin=data,stdout=sp.DEVNULL,check=True)
    media = working/'uploads.tar'
    with media.open('xb') as out:
        sp.run(['docker','exec',API,'tar','-C','/app/uploads','-cf','-','.'],stdout=out,check=True)
    sp.run(['tar','-tf',str(media)],stdout=sp.DEVNULL,check=True)
    (working/'SHA256SUMS').write_text(''.join(web.digest(f)+'  '+f.name+'\n' for f in (dump,media)))
    working.rename(base/stamp)
    print('Verified archive listings and saved backup',stamp,flush=True)


def compose(image, files, current):
    cmd = ['docker','compose','--project-directory',str(ROOT),'-p','tradecity']
    for f in files:
        require(Path(f).is_absolute() and Path(f).is_file(), 'Missing Compose input')
        cmd += ['-f',f]
    config = json.loads(sp.check_output(cmd+['config','--format','json'], stderr=sp.DEVNULL))['services']['preview-api']
    env = dict(pair.split('=',1) for pair in current['Env'])
    require(config['image']==image and all(env.get(k)==v for k,v in config['environment'].items()),
            'API configuration drift')
    return cmd


def switch_api(image, files, env):
    cmd = compose(image,files,env)
    sp.run(cmd+['up','-d','--no-deps','--no-build','--pull','never','--force-recreate','preview-api'],check=True)
    def ready():
        info=inspect(API)
        return info['Config']['Image']==image and info['State'].get('Health',{}).get('Status')=='healthy'
    wait_ready(ready)
    docker('exec',API,'node','--input-type=module','-e',
           'for(const path of ["health","homepage"]){const r=await fetch("http://127.0.0.1:8787/api/"+path,{signal:AbortSignal.timeout(5000)});if(!r.ok)process.exit(1)}')


def create_room(previous, name, image):
    cfg = previous['HostConfig']
    require(list(previous['NetworkSettings']['Networks'])==['tradecity'] and not cfg.get('Binds')
            and cfg['NetworkMode']=='tradecity' and not cfg['Privileged'], 'Review room host settings')
    args=['create','--name',name,'--network','tradecity','--restart',cfg['RestartPolicy']['Name'],
          '--memory',str(cfg['Memory']),'--memory-swap',str(cfg['MemorySwap']),
          '--cpus',str(cfg['NanoCpus']/1e9),'--pids-limit',str(cfg['PidsLimit']),
          '--log-driver',cfg['LogConfig']['Type']]
    if cfg['Init']:
        args.append('--init')
    if cfg['ReadonlyRootfs']:
        args.append('--read-only')
    for flag, key in [('--cap-drop','CapDrop'),('--security-opt','SecurityOpt')]:
        for value in cfg[key] or []:
            args.extend([flag,value])
    for key,value in cfg['LogConfig']['Config'].items():
        args.extend(['--log-opt',f'{key}={value}'])
    for port,hosts in cfg['PortBindings'].items():
        for host in hosts:
            args.extend(['-p',f"{host['HostIp']}:{host['HostPort']}:{port}"])
    for mount in cfg.get('Mounts') or []:
        args.extend(['--mount',f"type={mount['Type']},source={mount['Source']},target={mount['Target']}"+
                     (',readonly' if mount.get('ReadOnly') else '')])
    env = previous['Config']['Env']
    require(all('\n' not in s and '\r' not in s for s in env), 'Multiline environment')
    with tempfile.NamedTemporaryFile(mode='w',dir='/run') as secret:
        secret.write('\n'.join(env)+'\n')
        secret.flush()
        docker(*args,'--env-file',secret.name,image)
    created=inspect(name)
    require(set(created['Config']['Env'])==set(env), 'Room environment drift')
    for key in ['Memory','MemorySwap','NanoCpus','PidsLimit','ReadonlyRootfs','SecurityOpt','CapDrop','PortBindings']:
        require(created['HostConfig'][key]==cfg[key], 'Room settings changed for '+key)


def switch_rooms(source, target):
    idle()
    docker('stop','-t','8',ROOM)
    renamed = replaced = False
    try:
        docker('rename',ROOM,target)
        renamed = True
        docker('rename',source,ROOM)
        replaced = True
        docker('start',ROOM)
        wait_ready(health)
    except BaseException:
        if replaced:
            docker('stop','-t','8',ROOM)
            docker('rename',ROOM,source)
        if renamed:
            docker('rename',target,ROOM)
        docker('start',ROOM)
        wait_ready(health)
        raise


def deploy(folder):
    idle()
    api = inspect(API)['Config']
    room = inspect(ROOM)
    labels = api['Labels']
    require(labels['com.docker.compose.project']=='tradecity' and labels['com.docker.compose.project.working_dir']==str(ROOT),
            'Wrong Compose project')
    files=labels['com.docker.compose.project.config_files'].split(',')
    compose(api['Image'], files, api)
    changes=web.prepare(folder,LIVE)
    tag=folder.name
    new_api='tradecity-preview-api:'+tag
    new_rooms='tradecity-rooms:'+tag
    override=folder/'image.yml'
    override.write_text('services:\n  preview-api:\n    image: '+new_api+'\n')
    compose(new_api,files+[str(override)],api)
    docker('build','-q','-t',new_api,'commerce')
    docker('build','-q','-f','server/Dockerfile','-t',new_rooms,'.')
    previous=ROOM+'-before-'+tag
    pending=ROOM+'-next-'+tag
    backup()
    create_room(room,pending,new_rooms)
    state=dict(changes=changes,api=api['Image'],files=files,old_room=room['Id'],new_room=inspect(pending)['Id'])
    (folder/'rollback.json').write_text(json.dumps(state))
    idle()
    rooms_switched=web_started=False
    try:
        switch_api(new_api,files+[str(override)],api)
        switch_rooms(pending,previous)
        rooms_switched=True
        web_started=True
        web.apply(folder,LIVE,changes)
        health()
        require(inspect(API)['State']['Health']['Status']=='healthy','API unhealthy')
    except BaseException:
        try:
            if web_started:
                web.apply(folder,LIVE,changes,True)
        finally:
            try:
                if rooms_switched:
                    switch_rooms(previous,pending)
            finally:
                switch_api(api['Image'],files,api)
        raise
    print('Released',tag)


def rollback(folder):
    state=json.loads((folder/'rollback.json').read_text())
    current=inspect(API)['Config']
    previous=ROOM+'-before-'+folder.name
    require(current['Image']=='tradecity-preview-api:'+folder.name and inspect(ROOM)['Id']==state['new_room']
            and inspect(previous)['Id']==state['old_room'],'A different release is in use')
    compose(state['api'],state['files'],current)
    idle()
    web.apply(folder,LIVE,state['changes'],True)
    switch_rooms(previous,ROOM+'-next-'+folder.name)
    switch_api(state['api'],state['files'],current)
    print('Previous services restored. Database preserved.')


if __name__=='__main__':
    os.umask(0o077)
    parser=argparse.ArgumentParser()
    parser.add_argument('action',choices=['deploy','rollback','backup','check'])
    action=parser.parse_args().action
    if action=='check':
        state=health()
        require(inspect(API)['State']['Health']['Status']=='healthy','API unhealthy')
        print(json.dumps({k:state.get(k) for k in ['players','rooms','admission','lagMs','tickMs','skippedSnapshots','rankedOutbox']}))
        queue=state.get('rankedOutbox',{})
        require(queue.get('pending',0)<500,'Ranked result backlog requires attention')
        require(not queue.get('ioErrors',0),'Check the room volume for ranking storage errors')
        require(not queue.get('dropped',0),'Some ranked results were not saved')
        raise SystemExit(0)
    with (ROOT/'.delivery.lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        if action=='backup':
            backup()
        else:
            folder=Path.cwd()
            require(folder.parent==ROOT/'releases' and re.fullmatch(r'auto-[a-f0-9]{12}-[0-9]+',folder.name),'Wrong release folder')
            (deploy if action=='deploy' else rollback)(folder)
