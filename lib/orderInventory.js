export const RESTOCKED_ORDER_STATUSES=new Set(['CANCELLED','REFUNDED']);

export function aggregateVariantQuantities(items=[]){
  const quantities=new Map();
  for(const item of items){
    const variantId=String(item?.variantId||'');
    const quantity=Number(item?.quantity||0);
    if(!variantId||!Number.isSafeInteger(quantity)||quantity<=0)continue;
    quantities.set(variantId,(quantities.get(variantId)||0)+quantity);
  }
  return quantities;
}

export function inventoryTransition(previousStatus,nextStatus){
  const wasRestocked=RESTOCKED_ORDER_STATUSES.has(previousStatus);
  const willBeRestocked=RESTOCKED_ORDER_STATUSES.has(nextStatus);
  if(!wasRestocked&&willBeRestocked)return 'RESTORE';
  if(wasRestocked&&!willBeRestocked)return 'RESERVE';
  return 'NONE';
}

export async function restoreOrderInventory(tx,items){
  for(const [variantId,quantity] of aggregateVariantQuantities(items)){
    await tx.variant.updateMany({where:{id:variantId},data:{stock:{increment:quantity}}});
  }
}

export async function reserveOrderInventory(tx,items){
  for(const [variantId,quantity] of aggregateVariantQuantities(items)){
    const result=await tx.variant.updateMany({
      where:{id:variantId,stock:{gte:quantity}},
      data:{stock:{decrement:quantity}}
    });
    if(result.count!==1)throw new Error('OUT_OF_STOCK');
  }
}
