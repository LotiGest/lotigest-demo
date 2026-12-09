export const accountModules = {
  dashboard: 'Panel principal',
  residences: 'Residenciales',
  arrayan: 'Mapa de solares',
  gps: 'Mapa GPS',
  lots: 'Terrenos',
  clients: 'Clientes',
  sales: 'Ventas',
  contracts: 'Contratos',
  payments: 'Cuotas y pagos',
  collections: 'Residenciales y cobros',
  receipts: 'Recibos',
  reports: 'Reportes',
  finance: 'Finanzas',
  accounting: 'Contabilidad',
  pending: 'Solicitudes pendientes'
};
export const accountCatalogModules = ['dashboard','residences','arrayan','gps','lots'];
export function validAccountModules(value) {
  return Array.isArray(value) && value.length <= Object.keys(accountModules).length &&
    new Set(value).size === value.length && value.every(key=>typeof key==='string' && Object.hasOwn(accountModules,key));
}
export function accountPasswordMinimum(role) {
  return role==='admin'?12:10;
}
