// Prism's component builds ship no type declarations. prism-core exports the Prism object;
// the language files only register grammars on it.
declare module 'prismjs/components/prism-core.js' {
  const prism: unknown
  export default prism
}
declare module 'prismjs/components/prism-clike.js'
declare module 'prismjs/components/prism-javascript.js'
declare module 'prismjs/components/prism-typescript.js'
declare module 'prismjs/components/prism-json.js'
declare module 'prismjs/components/prism-css.js'
