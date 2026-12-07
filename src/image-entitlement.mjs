// Grant for one previously existing authenticated account. Fingerprint is an identifier, not a secret.
const NAMESPACE='lia-image-entitlement-v1:';
const APPROVED_FINGERPRINT='d69a58594c649b60ad151bded7e78bee2f0802cd3fb3400ede8af09865073947';
const EXISTING_BEFORE=1796685701;
const hex=bytes=>[...new Uint8Array(bytes)].map(x=>x.toString(16).padStart(2,'0')).join('');
export async function accountFingerprint(email){
 return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(NAMESPACE+String(email||'').trim().toLowerCase())));
}
export async function existingAccountMatches(account,fingerprint,cutoff){
 if(!account||!account.id||typeof account.email!=='string'||!Number.isSafeInteger(account.created_at)||account.created_at<=0||account.created_at>cutoff)return false;
 return await accountFingerprint(account.email)===fingerprint;
}
export async function bootstrapImageGrant(account,env){
 if(env.LIA_PREVIEW==='true'||env.LIA_IMAGE_BOOTSTRAP_DISABLED==='true'||env.LIA_UNLIMITED_IMAGE_USER_ID)return false;
 return existingAccountMatches(account,APPROVED_FINGERPRINT,EXISTING_BEFORE);
}
