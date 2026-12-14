// Only the designated Studio owner receives merchant access. No shared demo login.
import {diningFixture} from './dining-fixture.ts';
import {loadConfig} from '../src/config.ts';
import {openDatabase} from '../src/db.ts';

const config=loadConfig();
if(!config.preview||config.production||!config.databaseUrl||!config.adminAccess)
  throw Error('Requires the isolated preview with protected Studio access');
const db=await openDatabase(config);
try {
  await db.sql.begin(async tx=>{
    const admins=await tx`select id from users where is_admin and email is not null`;
    if(admins.length!==1)throw Error('Expected one Studio owner');
    const owner=admins[0].id;
    await diningFixture(tx,owner);
    const [vendor]=await tx`select id from vendors where slug='wura-preview' and slot_id='ama' and status='live'`;
    if(!vendor)throw Error('Kitchen slot unavailable');
    const members=await tx`select user_id from vendor_members where vendor_id=${vendor.id}`;
    if(members.length!==1||members[0].user_id!==owner)throw Error('Unexpected kitchen membership');
    console.log('Test kitchen ready. Access restricted to the existing owner.');
  });
}finally{await db.close();}
