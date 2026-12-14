const listKeys=['listing-favorites','compare','history','searches','price-alerts'];
const objectKeys=['seen-prices'];
const get=(storage,key,fallback)=>{try{return JSON.parse(storage.getItem(key))??fallback;}catch{return fallback;}};
export function migrateGuest(storage,userId){
 if(!userId)return;
 const marker='avenue-user-'+userId+'-guest-migrated-v217';
 if(storage.getItem(marker))return;
 const owner=storage.getItem('avenue-guest-migration-owner');
 if(owner&&owner!==userId)return;
 const prefix='avenue-user-'+userId+'-';
 for(const key of listKeys){
  const guest=get(storage,'avenue-'+key,[]),current=get(storage,prefix+key,[]);
  if(!Array.isArray(guest)||!Array.isArray(current))continue;
  const combined=[...current,...guest];
  const unique=[...new Map(combined.map(v=>[typeof v==='string'?v:JSON.stringify(v),v])).values()];
  storage.setItem(prefix+key,JSON.stringify(unique.slice(0,key==='compare'?4:key==='history'?50:key==='price-alerts'?100:10000)));
 }
 for(const key of objectKeys)storage.setItem(prefix+key,JSON.stringify({...get(storage,'avenue-'+key,{}),...get(storage,prefix+key,{})}));
 if(!storage.getItem(prefix+'catalog-filters')){const filters=storage.getItem('avenue-catalog-filters');if(filters)storage.setItem(prefix+'catalog-filters',filters);}
 storage.setItem('avenue-guest-migration-owner',userId);
 storage.setItem(marker,'1');
}
