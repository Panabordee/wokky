const assert = require('node:assert/strict');
const Module = require('node:module');
const { parseIssueResponse } = require('../src/lib/issue-response.ts');
const now = new Date('2026-10-07T01:00:00Z');
assert.equal(parseIssueResponse('IN_PROGRESS','Plan','2026-02-30T10:00',now).error, 'due');
assert.equal(parseIssueResponse('IN_PROGRESS','Plan','2026-10-07T07:00',now).error, 'due');
assert.equal(parseIssueResponse('DECLINED','', '',now).error, 'note');
assert.equal(parseIssueResponse('IN_PROGRESS','Plan','2026-10-08T10:00',now).expectedResolutionAt.toISOString(),'2026-10-08T03:00:00.000Z');
let actor, membership, request, history, notices, stale, failHistory;
const db = { helpRequest: { findUniqueOrThrow: async()=>request }, userDepartment:{findUnique:async()=>membership},
  $transaction: async callback => { const before = {...request}; const count = history;
    try {return await callback({helpRequest:{updateMany:async({data})=>{if(stale)return{count:0};Object.assign(request,data);return{count:1};}},helpRequestUpdate:{create:async()=>{if(failHistory)throw Error('history unavailable');history++;}}});}
    catch(e){request=before;history=count;throw e;}
  }
};
const mocks = {'next/cache':{revalidatePath(){}},'next/navigation':{redirect(url){throw Error(`REDIRECT:${url}`);}},'@/auth':{auth:async()=>({user:actor})},'@/lib/db':{db},'@/lib/permissions':{ADMIN_ROLES:['PRESIDENT','VICE_PRESIDENT']},'@/lib/activity':{logActivity:async()=>{}},'@/lib/notify':{notifyUsers:async()=>{notices++;},memberIdsOfDepartments:async()=>[]},'@/lib/events':{emit(){}}};
const load=Module._load; Module._load=function(name,...args){return mocks[name]??load.call(this,name,...args);};
const { updateHelpRequestStatus }=require('../src/app/(app)/requests/actions.ts');Module._load=load;
function reset(){actor={id:'raiser',orgRole:'MEMBER'};membership=null;request={id:'issue',raisedByUserId:'raiser',targetDepartmentId:'tech',updatedAt:now,expectedResolutionAt:null,status:'OPEN'};history=notices=0;stale=failHistory=false;}
function form(){const f=new FormData();f.set('id','issue');f.set('status','IN_PROGRESS');f.set('note','Investigate network');f.set('expectedResolutionAt','2090-10-08T10:00');f.set('version',now.toISOString());return f;}
(async()=>{
 reset();await assert.rejects(updateHelpRequestStatus(form()),/Forbidden/);assert.equal(history,0);
 reset();actor.id='receiver';membership={id:'membership'};await assert.rejects(updateHelpRequestStatus(form()),/saved=1/);assert.equal(request.status,'IN_PROGRESS');assert.equal(history,1);assert.equal(notices,1);
 reset();actor.id='receiver';membership={id:'membership'};stale=true;await assert.rejects(updateHelpRequestStatus(form()),/conflict/);assert.equal(history,0);assert.equal(notices,0);
 reset();actor.id='receiver';membership={id:'membership'};failHistory=true;await assert.rejects(updateHelpRequestStatus(form()),/history unavailable/);assert.equal(request.status,'OPEN');assert.equal(history,0);assert.equal(notices,0);
 console.log('ISSUE_RESPONSE_PERMISSION_ETA_CONFLICT_ROLLBACK_PASSED');
})().catch(e=>{console.error(e);process.exitCode=1;});
