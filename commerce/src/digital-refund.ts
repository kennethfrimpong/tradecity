import type {Deps} from './app.ts';

// Called only after authenticating a platform refund.processed webhook.
export async function digitalRefund({sql,now}:Deps,reference:string,data:Record<string,unknown>){
  const item=reference.startsWith('item-'),id=reference.slice(item?5:3),at=now();
  await sql.begin(async tx=>{
    const [q]=item
      ? await tx`select user_id,item,ghs_pesewas from item_quotes where id=${id}
          and initialized_at is not null and refunded_at is null for update`
      : await tx`select ghs_pesewas from city_quotes where id=${id}
          and initialized_at is not null and refunded_at is null for update`;
    if(!q)return;
    const amount=typeof data.amount==='string'&&/^\d+$/.test(data.amount)?Number(data.amount):data.amount;
    const key=data.refund_reference??data.id;
    const identified=(typeof key==='string'&&key.trim().length>0&&key.length<=200)||Number.isSafeInteger(key);
    if(data.currency!=='GHS'||typeof amount!=='number'||!Number.isSafeInteger(amount)||amount<=0||
        amount>q.ghs_pesewas||(amount!==q.ghs_pesewas&&!identified)){
      // Unidentified partial refunds cannot be deduplicated safely.
      await tx`insert into digital_refunds values(${reference},'review',0) on conflict do nothing`;
      return;
    }
    if(amount<q.ghs_pesewas){
      await tx`insert into digital_refunds values(${reference},${'refund-'+key},${amount}) on conflict do nothing`;
      const [total]=await tx`select sum(pesewas)::int as amount from digital_refunds where reference=${reference}`;
      if(total.amount<q.ghs_pesewas)return;
    }
    if(!item){
      await tx`update city_quotes set refunded_at=${at} where id=${id}`;
      await tx`update xsolla_payments set refunded_at=${at} where transaction_id=${reference}`;
      return;
    }
    await tx`update item_quotes set refunded_at=${at},closed_at=${at},access_code=null where id=${id}`;
    const changed=await tx`update boutique_receipts set returned_at=${at}
      where reference=${reference} and returned_at is null returning reference`;
    if(changed.length){
      await tx`delete from boutique_equipped where user_id=${q.user_id} and item=${q.item}`;
      await tx`delete from vehicle_parking where user_id=${q.user_id} and item=${q.item}`;
    }
  });
}
