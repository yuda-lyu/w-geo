import isenum from 'wsemi/src/isenum.mjs'


function relaPsdContent(ctGravel, ctSand, ctSilt, ctClay, opt = {}) {

    //ctCoarse
    let ctCoarse = null
    if (isenum(ctGravel) && isenum(ctSand)) {
        ctGravel = Number(ctGravel)
        ctSand = Number(ctSand)
        ctCoarse = ctGravel + ctSand
    }

    //ctFine
    let ctFine = null
    if (isenum(ctSilt) && isenum(ctClay)) {
        ctSilt = Number(ctSilt)
        ctClay = Number(ctClay)
        ctFine = ctSilt + ctClay
    }

    return {
        ctGravel,
        ctSand,
        ctSilt,
        ctClay,
        ctCoarse,
        ctFine,
    }
}


export default relaPsdContent
