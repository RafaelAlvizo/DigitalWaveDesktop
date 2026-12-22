// Runs only against the local Firebase suite. No production credentials required.
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {readFileSync}=require('node:fs');
const app='demo-digitalwave';
const host=port=>'http://127.0.0.1:'+port;
const api=host(5001)+'/'+app+'/us-central1/';
const auth=host(9099)+'/identitytoolkit.googleapis.com/v1/accounts:';
const db=host(8080)+'/v1/projects/'+app+'/databases/(default)/documents/teams/';
const rt=host(9000)+'/teams/';
async function send(url,body,token,expected=200){
  const res=await fetch(url,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined});
  const data=await res.json();
  assert.equal(res.status,expected,url.split('?')[0]+' '+JSON.stringify(data.error||{}));
  return data;
}
const account=async(email,verified=true)=>{
  const p={email,password:randomUUID(),returnSecureToken:true};
  const u=await send(auth+'signUp?key=demo',p);
  if(!verified)return u;
  await send(auth+'update?key=demo',{localId:u.localId,emailVerified:true},'owner');
  return send(auth+'signInWithPassword?key=demo',p);
};
const open=async(user,status)=> (await send(api+'myTeams',{data:{}},user.idToken,status)).result;
async function checkMeetings({team,owner,member,command,token}) {
  const guest = await command(member,'mcp.create',{permission:'full',workspaceControl:true});
  async function tool(key,name,args={},denied=false) {
    const {result} = await send(api+'assistantMcp?team='+team,
      {jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}},key);
    if (denied) return assert.equal(result.isError,true,name);
    assert.ok(!result.isError,name+' '+result.content[0].text.slice(0,160));
    return JSON.parse(result.content[0].text);
  }
  const room=await tool(token,'create_meeting',{
    title:'Team sync',invited:[member.localId],start:Date.now()+86400000,duration:45,
  });
  async function checkDuration(record,duration) {
    const get=await tool(guest.token,'get_meeting',{id:room.id});
    const listed=(await tool(token,'list_meetings')).items.find(m=>m.id===room.id);
    for (const m of [record,get,listed]) {
      assert.equal(m.duration,duration);
      assert.equal(m.end,duration===null?null:m.start+duration*60000);
      assert.equal(m.rev,record.rev);
      assert.deepEqual(m.invited,room.invited);
    }
  }
  await checkDuration(room,45);
  const edit=async (rev,change)=>tool(token,'update_meeting',{id:room.id,rev,...change});
  await checkDuration(await edit(0,{notes:'Carry duration'}),45);
  await checkDuration(await edit(1,{duration:null}),null);
  await checkDuration(await edit(2,{start:room.start+60000}),null);
  await tool(token,'cancel_meeting',{id:room.id,rev:0},true);
  assert.ok((await tool(token,'cancel_meeting',{id:room.id,rev:3})).cancelled);

  const channel='audio';
  const channelURL=rt+team+'/channelAccess/'+channel+'.json?ns='+app+'-default-rtdb';
  const setMembers=async users=>{
    const r=await fetch(channelURL,{method:'PUT',headers:{Authorization:'Bearer owner'},
      body:JSON.stringify({kind:'text',name:'Audio',users})});
    assert.ok(r.ok);
  };
  await setMembers({[owner.localId]:true,[member.localId]:true});
  const live=await tool(token,'start_meeting',{title:'Open call',channel,inviteChannel:false,auto:true,duration:null});
  const join={id:live.id,session:'guestSession'};
  assert.deepEqual(live.invited,[owner.localId]);
  assert.equal((await command(member,'meeting.join',join)).status,'admitted');
  const seat=db+team+'/meetings/'+live.id+'/peers/'+member.localId;
  async function age(seconds,status='admitted') {
    const r=await fetch(seat+'?updateMask.fieldPaths=seen&updateMask.fieldPaths=status',{
      method:'PATCH',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},
      body:JSON.stringify({fields:{seen:{integerValue:String(Date.now()-seconds*1000)},status:{stringValue:status}}}),
    });
    assert.ok(r.ok);
  }
  const pulse=(parameters,denied)=>tool(guest.token,'workspace_action',{action:'meeting.pulse',parameters},denied);
  await age(110);
  await command(member,'meeting.ice',join,403);
  await pulse({...join,session:'replaced'},true);
  assert.equal(await pulse({...join,muted:true}),'admitted');
  assert.equal((await send(seat,null,member.idToken)).fields.muted.booleanValue,true);
  await age(310);
  await command(member,'meeting.pulse',join,403);
  await age(110,'removed');
  await pulse(join,true);
  await age(110);
  assert.equal(await command(member,'meeting.pulse',join),'admitted');
  await setMembers({[owner.localId]:true});
  await pulse(join,true);
  console.log('PASS meeting durations, guest access, revisions, cancellation and session recovery via API and MCP');
}

(async()=>{
 const stamp=randomUUID();
 const email=name=>name+'-'+stamp+'@example.com';
 const a=await account(email('owner')),team=(await open(a)).teams[0].id;
 const command=async(user,action,p={},status=200)=> (await send(api+'workspace',{data:{team,action,p}},user.idToken,status)).result;
 const {boardTemplate}=await import('../functions/core/model.mjs');
 const board='testBoard';
 await command(a,'board.create',{id:board,config:boardTemplate('Launch','DigitalWave','DW')});
 const ticket={board,id:'welcome',column:'todo',values:{title:'Welcome'}};
 await command(a,'ticket.save',ticket);
 await command(a,'invite.create',{email:email('reader').toUpperCase(),role:'member'});
 await command(a,'invite.create',{email:email('outside'),role:'member'});
 await command(a,'invite.cancel',{email:email('outside')});
 const b=await account(email('reader')),outside=await account(email('outside'));
 const unverified=await account(email('pending'),false);
 await open(unverified,401);
 assert.equal((await open(outside)).teams.length,1);
 assert.equal((await open(b)).joined,team);
 assert.equal((await open(b)).teams.length,2);
 assert.deepEqual(await command(a,'invite.list'),[]);
 const ticketURL=db+team+'/boards/'+board+'/tickets/welcome';
 assert.equal((await send(ticketURL,null,b.idToken)).fields.values.mapValue.fields.title.stringValue,'Welcome');
 await send(ticketURL,null,outside.idToken,403);
 await command(outside,'ticket.lookup',{board,seq:1},403);
 await command(b,'invite.create',{email:email('outsider'),role:'admin'},403);
 await command(b,'ticket.save',{...ticket,id:'evil'},403);
 await command(a,'board.create',{id:'future',config:boardTemplate('Future','DigitalWave','FUT')});
 await send(db+team+'/boards/future',null,b.idToken);
 const presence=u=>fetch(rt+team+'/presence.json?ns='+app+'-default-rtdb&auth='+u.idToken);
 assert.equal((await presence(b)).status,200);
 assert.equal((await presence(outside)).status,401);
 const {token}=await command(a,'mcp.create',{permission:'full',workspaceControl:true});
 const rpc=async(method,params={})=>(await send(api+'assistantMcp?team='+team,{jsonrpc:'2.0',id:1,method,params},token)).result;
 assert.ok((await rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'qa',version:'1'}})).serverInfo);
 assert.ok((await rpc('tools/list')).tools.some(t=>t.name==='list_boards'));
 assert.match(JSON.stringify(await rpc('tools/call',{name:'list_boards',arguments:{}})),/Launch/);
 assert.deepEqual(await send(api+'assistantMcp/manifest'),JSON.parse(readFileSync('public/mcp-manifest.json')));
 await checkMeetings({team,owner:a,member:b,command,token});
 await command(a,'member.remove',{member:b.localId,rev:1});
 await send(ticketURL,null,b.idToken,403);
 assert.equal((await presence(b)).status,401);
 assert.equal((await open(b)).teams.length,1);
 console.log('PASS verified sign-in, invitations, cancellation, board reads, blocked edits, team isolation, MCP and revocation');
})().catch(e=>{console.error(e);process.exitCode=1;});
