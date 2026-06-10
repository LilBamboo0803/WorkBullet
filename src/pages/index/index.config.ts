export default typeof definePageConfig === 'function'
  ? definePageConfig({ navigationBarTitleText: '工作手帐' })
  : { navigationBarTitleText: '工作手帐' }