// Synthetic data in a disposable PGlite database. Never uses DATABASE_URL.
import {testApp} from '../test/helpers.ts';
const t=await testApp();
try {
  const admin=await t.signIn('studio@example.test',{admin:true});
  const at=t.deps.now();
  await t.sql`insert into city_visits(visit,actor,kind,country,started,last_seen)
    select md5(n::text),md5((n%32003)::text),case when (n%32003)%4=0 then 'account' else 'guest' end,
      (array['GH','NG','GB','JP','US','CA','ZA','FR','DE','KE','BR'])[1+n%11],
      ${at}::timestamptz-(100000-n)*interval '60 seconds',${at} from generate_series(1,100000) n`;
  await t.sql`insert into city_audience select (started at time zone 'UTC')::date,country,actor,kind,count(*)
    from city_visits group by 1,2,3,4`;
  await t.sql`insert into city_audience select 'infinity'::date,country,actor,kind,count(*)
    from city_visits group by 2,3,4`;
  await t.sql`insert into city_interest(day,country,kind,activity,visits)
    select (started at time zone 'UTC')::date,country,kind,'shopping',count(*) from city_visits group by 1,2,3`;
  await t.sql`insert into city_journeys(visit,started,country,homepage,loading,rendered,suspected) select visit,started,country,true,true,true,false from city_visits`;
  await t.sql`analyze city_journeys`;
  await t.sql`analyze city_visits`;await t.sql`analyze city_audience`;
  for(const filter of [{report:'overview'},{report:'overview'},{report:'overview',lifetime:true},{report:'insights'},{report:'insights',lifetime:true},{report:'insights',country:'GH'},{lifetime:true,details:true,unique:true},{details:true},{details:true,unique:true},{country:'GH',details:true,unique:true}]){
    const start=performance.now();
    const r=await admin.post('/api/admin/audience',filter);
    if(r.status!==200)throw Error(JSON.stringify(r.body));
    console.log(filter,Math.round(performance.now()-start)+' ms',r.body.summary??r.body.retention??r.body.rows.length);
  }
}finally{await t.close();}
