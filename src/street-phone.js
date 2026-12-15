import catalog from '../commerce/src/boutique-catalog.json';
import { usd, clear, h } from './business/kit.js';
import { createHandset } from './handset.js';
import { drawDistrictMap } from './district-map.js';
import './street-phone.css';

const vehicleItems=catalog.filter(item=>item.kind==='vehicle');

export function createStreetPhone({dialog,player,garage,summon,track,openVehicles,handsetOptions}) {
  const screen=h('div.phone-screen');
  const status=h('p.phone-status',{role:'status'});
  const handset=createHandset({dialog,player,rides:screen,status,renderRides:showGarage,...handsetOptions});
  let selected=null;
  function showGarage() {
    const vehicles=garage();
    if(selected&&!vehicles.some(spot=>spot.item===selected))selected=null;
    selected??=vehicles[0]?.item;
    const spot=vehicles.find(spot=>spot.item===selected);
    const map=spot?h('canvas.garage-map',{width:300,height:246,'aria-label':'Map with your parked vehicle and current location'}):null;
    clear(screen,h('h2','Garage'),
      vehicles.length?vehicles.map(vehicle=>{
        const item=vehicleItems.find(entry=>entry.id===vehicle.item);
        return h('button.handset-action',{type:'button','aria-pressed':selected===vehicle.item,
          onclick:()=>{selected=vehicle.item;showGarage();}},item?.name??'Vehicle',
        h('small',` · ${Math.round(Math.hypot(player.x-vehicle.x,player.z-vehicle.z))} m`));
      }):h('p','Your parked vehicles will appear here. Visit a vehicle stand to find a ride.'),
      spot?h('button.handset-action.handset-primary',{type:'button',onclick:()=>{
        const issue=summon(spot.item);
        if(issue)status.textContent=issue;else dialog.close();
      }},'Summon here'):null,
      map,spot?h('button.handset-action',{type:'button',onclick:()=>{
        if(track(spot))dialog.close();
        else status.textContent='Walk closer to a road or path to start directions.';
      }},'Get directions'):null,
      h('button.handset-action',{type:'button',onclick:()=>{dialog.close();openVehicles();}},'Browse vehicles'));
    if(map){
      const {ctx,X,Z}=drawDistrictMap(map,{width:300,height:246});
      for(const [point,color] of [[player,'#f7f2df'],[spot,'#ffe05b']]){
        ctx.beginPath();ctx.arc(X(point.x),Z(point.z),5,0,Math.PI*2);
        ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='#1d1939';ctx.lineWidth=2;ctx.stroke();
      }
    }
  }
  return {open:handset.open,back:handset.back,radioPlaying:handset.radioPlaying,render:handset.tick};
}

export function vehicleOffer(type) {
  const item=vehicleItems.find(entry=>entry.type===type);
  return item&&{id:item.id,name:item.name,cost:usd(item.usdCents)};
}
