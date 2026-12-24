// OpenUltron companion only passes a draft via a URL fragment. No automatic
// API requests, no credentials, no permission grants.
export function readCompanionDraft(hash:string): string | null {
  if(!hash.startsWith('#mesa-draft='))return null;
  try{
    const value=decodeURIComponent(hash.slice('#mesa-draft='.length)).trim();
    return value&&value.length<=300&&!/[\x00-\x1f\x7f]/.test(value)?value:null;
  }catch{return null;}
}
