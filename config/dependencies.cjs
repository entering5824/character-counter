module.exports = {
  forbidden: [
    { name: 'no-cycles', severity: 'error', from: {}, to: { circular: true } },
    ...['gi','zzz','hsr','ww'].map(game => ({
      name: game + '-isolation', severity: 'error',
      from: { path: '/obs/games/' + game + '/' },
      to: { path: '/obs/games/', pathNot: '/obs/games/' + game + '/' }
    })),
  ],
  options: { tsConfig: {fileName:'config/tsconfig.json'}, doNotFollow:{path:'node_modules'} },
}
