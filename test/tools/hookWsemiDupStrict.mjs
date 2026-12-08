const STRICT = new URL('./wsemiInterp1DupStrict.mjs', import.meta.url).href


//把本套件src/(含src/lib/)對wsemi/src/interp1.mjs之引用導向替身, 其他模組之引用不受影響
export async function resolve(specifier, context, nextResolve) {
    let parent = context.parentURL
    if (specifier === 'wsemi/src/interp1.mjs' && typeof parent === 'string' && /\/src\/(lib\/)?[^/]+\.mjs$/.test(parent) && !parent.includes('/node_modules/')) {
        return { url: STRICT, shortCircuit: true }
    }
    return nextResolve(specifier, context)
}
