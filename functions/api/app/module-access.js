import {accountCatalogModules,validAccountModules} from '../../../account-modules.mjs';

export async function accountModuleAccess(db,username) {
  const row=await db.prepare('SELECT modules FROM app_user_modules WHERE username=?').bind(username).first();
  if(!row)return [...accountCatalogModules]; // Existing seller accounts retain catalog access.
  const modules=JSON.parse(row.modules);
  return validAccountModules(modules)?modules:[];
}
