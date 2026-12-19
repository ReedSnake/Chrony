export function createCalendarEventCache({ttl=30000,limit=16,now=Date.now}={}){
  const entries=new Map();let scope=null;
  function select(user){if(scope!==user){entries.clear();scope=user;}}
  return {
    read(user,key){if(!user)return null;select(user);const entry=entries.get(key);if(!entry)return null;if(now()-entry.at>=ttl){entries.delete(key);return null;}return entry.events;},
    write(user,key,events){if(!user)return;select(user);entries.delete(key);entries.set(key,{at:now(),events});while(entries.size>limit)entries.delete(entries.keys().next().value);},
    clear(){entries.clear();scope=null;},
  };
}
