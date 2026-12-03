// Build from compatible tools already present in directories named by the contributor.
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const resolvers = [root, ...process.argv.slice(2)].map((folder) =>
  createRequire(join(resolve(folder), 'package.json')),
)
function locate(id, optional = false) {
  for (const req of resolvers) {
    try {
      return req.resolve(id)
    } catch (error) {
      if (error.code !== 'MODULE_NOT_FOUND' && error.code !== 'ERR_PACKAGE_PATH_NOT_EXPORTED') throw error
    }
  }
  if (optional) return undefined
  throw Error('已有工具目录中缺少 ' + id + '。请传入包含相应依赖的项目路径。')
}
const pkg = (name) => dirname(locate(name + '/package.json'))
const slash = (s) => s.replaceAll('\\', '/')
const three = locate('three', true),
  threeTypes = locate('@types/three/package.json', true)
const preferred = three && threeTypes ? 'threeScene.ts' : 'nativeScene.ts'
const renderer = join(root, 'src', 'excavation', preferred)
const ts = (await import(pathToFileURL(locate('typescript')).href)).default
const config = ts.readConfigFile(join(root, 'tsconfig.json'), ts.sys.readFile)
const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, root)
const reactTypes = pkg('@types/react'),
  domTypes = pkg('@types/react-dom'),
  viteDir = pkg('vite')
const paths = {
  ...parsed.options.paths,
  '@field-renderer': [renderer],
  react: [join(reactTypes, 'index.d.ts')],
  'react/jsx-runtime': [join(reactTypes, 'jsx-runtime.d.ts')],
  'react-dom/client': [join(domTypes, 'client.d.ts')],
  vitest: [join(pkg('vitest'), 'dist', 'index.d.ts')],
}
if (threeTypes) paths.three = [join(dirname(threeTypes), 'index.d.ts')]
const sources = parsed.fileNames.filter(
  (file) =>
    preferred === 'threeScene.ts' || (!file.endsWith('/threeScene.ts') && !file.endsWith('\\threeScene.ts')),
)
sources.push(join(viteDir, 'client.d.ts'))
const program = ts.createProgram(sources, { ...parsed.options, paths, types: [] })
const diagnostics = [...parsed.errors, ...ts.getPreEmitDiagnostics(program)]
if (diagnostics.length) {
  console.error(
    ts.formatDiagnosticsWithColorAndContext(diagnostics, {
      getCanonicalFileName: (x) => x,
      getCurrentDirectory: () => root,
      getNewLine: () => '\n',
    }),
  )
  process.exitCode = 1
} else {
  console.log('TypeScript passed. Terrain renderer: ' + preferred)
  const imports = ['react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'react', 'react-dom']
  if (three && threeTypes) imports.push('three')
  const alias = imports.map((id) => ({ find: new RegExp('^' + id + '$'), replacement: slash(locate(id)) }))
  alias.push({ find: '@field-renderer', replacement: slash(renderer) })
  const { build } = await import(pathToFileURL(join(viteDir, 'dist/node/index.js')).href)
  await build({
    root,
    configFile: false,
    base: './',
    resolve: { alias },
    build: { chunkSizeWarningLimit: 650 },
  })
}
