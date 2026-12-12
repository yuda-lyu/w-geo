import get from 'lodash-es/get.js'
import map from 'lodash-es/map.js'
import isestr from 'wsemi/src/isestr.mjs'
import { isFinNum } from './lib/_num.mjs'


function calcLiquefactionSptAddPropsBasic(ltdt) {

    //add, 各欄皆取自輸入, 以有效數字判定並以Number轉值(帳本R-NUM-JUDGE-01; Number與cdbl於有效數字同值), 非有效數字(含'0x10'、'Infinity'、'1e400')即改取次一來源欄, 皆無則為null
    ltdt = map(ltdt, (v) => {

        //FC
        let FC = null
        if (isFinNum(get(v, 'FC'))) {
            FC = Number(v.FC)
        }
        else if (isFinNum(get(v, 'ctFine'))) {
            FC = Number(v.ctFine)
        }
        else if (isFinNum(get(v, 'ctSilt')) && isFinNum(get(v, 'ctClay'))) {
            FC = Number(v.ctSilt) + Number(v.ctClay)
        }
        v.FC = FC

        //rd, 乾單位重rd(kN/m3)
        let rd = null
        if (isFinNum(get(v, 'rd'))) {
            rd = Number(v.rd)
        }
        else if (isFinNum(get(v, 'Gt_dry'))) {
            rd = Number(v.Gt_dry)
        }
        v.rd = rd

        //rsat, 飽和單位重rsat(kN/m3)
        let rsat = null
        if (isFinNum(get(v, 'rsat'))) {
            rsat = Number(v.rsat)
        }
        else if (isFinNum(get(v, 'Gt_sat'))) {
            rsat = Number(v.Gt_sat)
        }
        v.rsat = rsat

        //N60
        let N60 = null
        if (isFinNum(get(v, 'N60'))) {
            N60 = Number(v.N60)
        }
        else if (isFinNum(get(v, 'SPTN'))) {
            N60 = Number(v.SPTN)
        }
        v.N60 = N60

        //soilClassification
        let soilClassification = ''
        if (isestr(get(v, 'soilClassification'))) {
            soilClassification = v.soilClassification
        }
        else if (isestr(get(v, 'USCS'))) {
            soilClassification = v.USCS
        }
        v.soilClassification = soilClassification

        return v
    })

    return ltdt
}


export default calcLiquefactionSptAddPropsBasic
