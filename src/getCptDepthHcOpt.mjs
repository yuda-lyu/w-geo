import each from 'lodash-es/each.js'
import map from 'lodash-es/map.js'
import get from 'lodash-es/get.js'
import size from 'lodash-es/size.js'
import isNumber from 'lodash-es/isNumber.js'
import max from 'lodash-es/max.js'
import flattenDeep from 'lodash-es/flattenDeep.js'
// import cloneDeep from 'lodash-es/cloneDeep.js'
import dig from 'wsemi/src/dig.mjs'
import isestr from 'wsemi/src/isestr.mjs'
import isint from 'wsemi/src/isint.mjs'
import iseobj from 'wsemi/src/iseobj.mjs'
import isnum from 'wsemi/src/isnum.mjs'
import cint from 'wsemi/src/cint.mjs'
import cdbl from 'wsemi/src/cdbl.mjs'
import pmSeries from 'wsemi/src/pmSeries.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import isarr from 'wsemi/src/isarr.mjs'
import isstr from 'wsemi/src/isstr.mjs'
import genSerie from 'w-highcharts/src/genSerie.mjs'
import renderNoDataByChart from 'w-highcharts/src/renderNoDataByChart.mjs'
import getMarker from 'w-highcharts/src/getMarker.mjs'
import getColor from 'w-highcharts/src/getColor.mjs'
import { genHtText, genHtTextSub, genTextParentheses, getFontfamily } from './_hc.mjs'
import { getIcInfor } from './_cpt.mjs'
import { extractLtdtDepthAndData } from './_share.mjs'


function getOption(optParam = {}) {

    //ro
    let ro = getOptReader('w-geo getCptDepthHcOpt', optParam)

    //isDisplayDataMode
    let isDisplayDataMode = (v) => ['line', 'line(grey)', 'marker', 'markers', 'dot point', 'small point', 'marker point'].includes(v)

    //dataPoints
    let dataPoints = ro('dataPoints', [], isarr)
    let dataPointsColor = ro('dataPointsColor', undefined, isestr)
    let dataPointsMarkerSize = ro.num('dataPointsMarkerSize', undefined)
    let dataPointsMultiSeries = ro('dataPointsMultiSeries', false, isbol) //若為多數據時, 各數據格式為{name:名稱,data:陣列數據}

    //margin
    let marginTop = ro.num('marginTop', 70) //影響legend position
    let marginBottom = ro.num('marginBottom', 10) //影響legend position
    let marginLeft = ro.num('marginLeft', 90) //影響legend position
    let marginRight = ro.num('marginRight', 1) //影響legend position, 1px時可能會出現右邊框消失問題

    let yLabel = ro('xLabel', '', isstr)
    let yLabelFontSize = ro.num('xLabelFontSize', 12)
    let yTickLabelFontSize = ro.num('xTickLabelFontSize', 12)
    // let yUnit = get(optParam, 'xUnit', '') //於調用處已併入label故不使用
    let yDig = ro.num('xDig', undefined)
    let yLimMin = ro.num('xLimMin', undefined)
    let yLimMax = ro.num('xLimMax', undefined)
    let ySoftMin = ro.num('xSoftMin', undefined)
    let ySoftMax = ro.num('xSoftMax', undefined)
    let useAutoYSoftMax = ro('useAutoXSoftMax', true, isbol)
    let ratioAutoYSoftMax = ro.num('ratioAutoXSoftMax', 1.5)
    let yTickInterval = ro.num('xTickInterval', undefined)
    let xLabel = ro('yLabel', '', isstr)
    let xLabelFontSize = ro.num('yLabelFontSize', 12)
    let xTickLabelFontSize = ro.num('yTickLabelFontSize', 12)
    // let xUnit = get(optParam, 'yUnit', '') //於調用處已併入label故不使用
    let xDig = ro.num('yDig', undefined)
    let xLimMin = ro.num('yLimMin', 0) //深度最小預設為0
    let xLimMax = ro.num('yLimMax', undefined)
    let xSoftMin = ro.num('ySoftMin', undefined)
    let xSoftMax = ro.num('ySoftMax', undefined)
    let useAutoXSoftMax = ro('useAutoYSoftMax', true, isbol)
    let ratioAutoXSoftMax = ro.num('ratioAutoYSoftMax', 1.1)

    let condenseXLabel = ro('condenseYLabel', false, isbol) //外部y代表深度
    let displayDataMode = ro('displayDataMode', 'line', isDisplayDataMode)
    let useLegend = ro('useLegend', false, isbol)
    let useTooltip = ro('useTooltip', true, isbol)
    let addStaticPP = ro('addStaticPP', false, isbol)
    let addFS1 = ro('addFS1', false, isbol)
    let addIcRanges = ro('addIcRanges', false, isbol)

    //margin
    let margin = {
        marginTop,
        marginBottom,
        marginLeft: condenseXLabel ? 1 : marginLeft,
        marginRight,
    }

    //ltseries
    let ltseries = []

    //noData
    let noData = true
    each(dataPoints, (v, i) => {
        if (size(v.data) > 0) {
            noData = false
            return false
        }
    })
    if (noData) {

        //default data
        dataPoints = [[[0, 0]]]

        //close tooltip, 滑鼠移至隱藏點還是會跳出tooltip得關閉
        useTooltip = false
        useLegend = false

    }

    //add dataPoints
    each(dataPoints, (v, i) => {
        // console.log(i, 'v', v)

        //mode
        let mode = get(v, 'mode', '')

        //s
        let s = null

        //auto
        if (mode === '') {

            //colorIndex
            let colorIndex = i
            if (isint(get(v, 'colorIndex'))) {
                colorIndex = cint(v.colorIndex)
            }

            //genSerie
            s = genSerie(displayDataMode, v.name, v.data, colorIndex)

            //dataPointsColor
            if (isestr(dataPointsColor)) {
                s.marker.fillColor = dataPointsColor
            }

            //dataPointsMarkerSize
            if (isnum(dataPointsMarkerSize)) {
                s.marker.radius = cdbl(dataPointsMarkerSize)
            }

            //dataPointsMultiSeries
            if (dataPointsMultiSeries) {
                s.marker.symbol = getMarker(i).symbol
                s.marker.fillColor = getColor(i)
            }

            //compare
            if (get(v, 'compare')) {
                s.marker.radius -= 1 //樣本尺寸減小
                s.marker.fillColor = 'transparent' //透明
                s.marker.lineColor = 'rgba(0,0,0,0.5)' //線改半透明灰色
            }

        }
        else if (mode === 'custom') {
            s = v
        }
        else {
            throw new Error(`invalid mode: must be '' or 'custom'`)
        }

        //check
        if (iseobj(s)) {

            //push
            ltseries.push(s)

        }

        // //s
        // let s = genSerie(displayDataMode, v.name, v.data)

        // //noData
        // if (noData) {
        //     s.lineWidth = 0
        //     s.marker.enabled = false
        // }

        // //push
        // ltseries.push(s)

    })

    //xSoftMax, 有給予xSoftMax就直接使用, 若未給予xLimMax才自動計算xSoftMax
    // console.log(xLabel, 'useAutoXSoftMax', useAutoXSoftMax, 'ratioAutoXSoftMax', ratioAutoXSoftMax, 'xSoftMax', xSoftMax, 'xLimMax', xLimMax)
    if (useAutoXSoftMax && !isNumber(xSoftMax) && !isNumber(xLimMax)) {
        let psx = map(ltseries, (v) => {
            return map(v.data, 0)
        })
        psx = flattenDeep(psx)
        let psxMax = max(psx)
        xSoftMax = psxMax * ratioAutoXSoftMax
        // console.log('calc xSoftMax', xSoftMax, 'psxMax', psxMax)
    }

    //ySoftMax, 有給予ySoftMax就直接使用, 若未給予yLimMax才自動計算ySoftMax
    // console.log(xLabel, 'useAutoYSoftMax', useAutoYSoftMax, 'ratioAutoYSoftMax', ratioAutoYSoftMax, 'ySoftMax', ySoftMax, 'yLimMax', yLimMax)
    if (useAutoYSoftMax && !isNumber(ySoftMax) && !isNumber(yLimMax)) {
        let psy = map(ltseries, (v) => {
            return map(v.data, 1)
        })
        psy = flattenDeep(psy)
        let psyMax = max(psy)
        ySoftMax = psyMax * ratioAutoYSoftMax
        // console.log('calc ySoftMax', ySoftMax, 'psyMax', psyMax)
    }

    //addStaticPP
    if (addStaticPP) {

        //xmax
        let xmax = null
        if (isNumber(xLimMax)) {
            xmax = xLimMax
        }
        // else if (isNumber(xSoftMax)) { //實際繪製PP線以指定xLimMax或實際數據最大值為準
        //     xmax = xSoftMax
        // }
        else {
            let psx = map(ltseries, (v) => {
                // return map(v.data, 'x', null) //因需加速故點改為陣列
                // return map(v.data, '1', null) //因需加速故點改為陣列
                return map(v.data, '0', null) //因需加速故點改為陣列
            })
            psx = flattenDeep(psx)
            xmax = max(psx)
        }

        //ppmax, 水假設單位重1(t/m3)
        let ppmax = xmax * 1 * (1000 * 9.81 / 1e6) //MPa

        //s
        let s = {
            name: 'static pp', //預設沒開啟legend故不會顯示
            data: [[0, 0], [xmax, ppmax]],
            lineWidth: 2,
            color: '#f26',
            marker: {
                enabled: false,
            },
        }

        //push
        ltseries.push(s)

    }

    //addFS1
    if (addFS1) {

        //xmax
        let xmax = null
        if (isNumber(xLimMax)) {
            xmax = xLimMax
        }
        // else if (isNumber(xSoftMax)) { //實際繪製FS=1線以指定xLimMax或實際數據最大值為準
        //     xmax = xSoftMax
        // }
        else {
            let psx = map(ltseries, (v) => {
                // return map(v.data, 'x', null) //因需加速故點改為陣列
                // return map(v.data, '1', null) //因需加速故點改為陣列
                return map(v.data, '0', null) //因需加速故點改為陣列
            })
            psx = flattenDeep(psx)
            xmax = max(psx)
        }

        //s
        let s = {
            name: 'FS=1', //預設沒開啟legend故不會顯示
            data: [[0, 1], [xmax, 1]],
            lineWidth: 2,
            color: '#f26',
            marker: {
                enabled: false,
            },
        }

        //push
        ltseries.push(s)

    }

    //useYGridLine, yPlotBands
    let useYGridLine = true
    let yPlotBands
    let yPlotLines
    if (addIcRanges) {
        useYGridLine = false
        let icis = getIcInfor()
        yPlotBands = map(icis, (ici) => {
            return {
                from: ici.min,
                to: ici.max,
                color: ici.colorSecondary,
                borderColor: 'rgba(255,255,255,0.5)',
                borderWidth: 1,
            }
        })
        // yPlotLines = map(icis, (ici) => {
        //     return {
        //         dashStyle: 'Solid',
        //         value: ici.max,
        //         width: 10,
        //         color: 'black',
        //     }
        // })
    }

    //options
    let options = {

        credits: {
            enabled: false //不顯示highchart icon
        },

        navigation: {
            buttonOptions: {
                enabled: false //若有引用export.js時關閉匯出按鈕
            }
        },

        boost: {
            enabled: false, //深度圖需關閉
            // useGPUTranslations: true,
        },

        chart: {
            animation: false, //關閉初始動畫
            inverted: true,
            //zoomType: 'xy',
            ...margin,
            backgroundColor: 'transparent',
            plotBorderColor: '#222',
            plotBorderWidth: 1,
            events: {
                render: function () {
                    let chart = this

                    if (noData) {
                        let invXY = true
                        renderNoDataByChart(chart, { invXY })
                    }

                },
            },
        },

        plotOptions: {
            series: {
                animation: false, //關閉初始動畫
            },
        },

        title: {
            text: '',
        },

        xAxis: {
            crosshair: true,
            // opposite: true,
            title: {
                useHTML: true,
                text: xLabel,
                margin: 5,
                style: {
                    fontFamily: getFontfamily(),
                    fontSize: xLabelFontSize + 'pt',
                    color: '#000',
                    textAlign: 'center',
                    lineHeight: '1.1rem',
                }
            },
            // reversed: true,
            // type: 'logarithmic',

            // minRange: 1,

            lineColor: 'rgba(0,0,0,0.8)',
            lineWidth: 1,

            // tickAmount: 10,
            // tickInterval: xTickInterval,
            gridLineColor: 'rgba(0,0,0,0.2)',
            gridLineWidth: 1,

            // minorTickInterval: 1,
            minorGridLineColor: 'rgba(0,0,0,0.1)',
            minorGridLineWidth: 0,

            tickPosition: 'inside',
            tickColor: '#222',
            tickWidth: 1,

            minorTickPosition: 'inside',
            minorTickColor: '#666',
            minorTickLength: 5,
            minorTickWidth: 1,

            softMin: xSoftMin,
            softMax: xSoftMax,

            labels: {
                autoRotation: 0,
                // distance: 50,
                // padding: 0,
                // y: -10,
                style: {
                    fontSize: xTickLabelFontSize + 'px',
                    color: '#222',
                },
                formatter: function() {
                    if (isNumber(xDig)) {
                        return dig(this.value, xDig)
                    }
                    return this.value
                },
            },

            // tickPositioner: function () { //若有監聽tickPositioner會調用2次
            //     // console.log('x tickPositioner')
            //     yDigTrans = getDigFromTickPositions(this.tickPositions)
            // },

        },

        yAxis: {
            crosshair: true,
            opposite: true,
            title: {
                useHTML: true,
                text: yLabel,
                margin: 0,
                // x: -10,
                y: -5, //15
                style: {
                    fontFamily: getFontfamily(),
                    fontSize: yLabelFontSize + 'pt',
                    color: '#000',
                    textAlign: 'center',
                    lineHeight: '1.1rem',
                },
            },
            // reversed: true,
            // type: 'logarithmic',

            // minRange: 1,

            plotBands: yPlotBands,
            plotLines: yPlotLines,

            lineColor: 'rgba(0,0,0,0.8)',
            lineWidth: 1,

            // tickAmount: 10,
            // tickInterval: 10,
            tickInterval: yTickInterval,
            gridLineColor: 'rgba(0,0,0,0.2)',
            gridLineWidth: useYGridLine ? 1 : 0,

            // minorTickInterval: 1,
            minorGridLineColor: 'rgba(0,0,0,0.1)',
            minorGridLineWidth: 0,

            tickPosition: 'inside',
            tickColor: '#222',
            tickWidth: 1,

            minorTickPosition: 'inside',
            minorTickColor: '#666',
            minorTickLength: 5,
            minorTickWidth: 1,

            softMin: ySoftMin,
            softMax: ySoftMax,

            // tickAmount: 3,

            labels: {
                autoRotation: 0,
                // overflow: 'allow', //會遮蔽造成無法辨識數字
                // distance: 50,
                // padding: 0,
                y: 5, //-10
                style: {
                    fontSize: yTickLabelFontSize + 'px',
                    color: '#222',
                },
                formatter: function() {
                    if (isNumber(yDig)) {
                        return dig(this.value, yDig)
                    }
                    return this.value
                },
            },

            // tickPositioner: function () { //若有監聽tickPositioner會調用2次
            //     // console.log('y tickPositioner')
            //     yDigTrans = getDigFromTickPositions(this.tickPositions)
            // },

        },

        tooltip: {
            enabled: false,
        },

        legend: {
            enabled: false,
        },

        series: ltseries,

    }

    if (isNumber(xLimMin)) {
        options.xAxis.min = xLimMin
        options.xAxis.endOnTick = false
    }
    if (isNumber(xLimMax)) {
        options.xAxis.max = xLimMax
        options.xAxis.endOnTick = false
    }

    if (isNumber(yLimMin)) {
        options.yAxis.min = yLimMin
        options.yAxis.endOnTick = false
    }
    if (isNumber(yLimMax)) {
        options.yAxis.max = yLimMax
        options.yAxis.endOnTick = false
    }

    //useLegend
    if (useLegend) {
        options.legend = {
            enabled: true,
            shared: true,
            useHTML: true,
            floating: true,
            layout: 'vertical',
            align: 'right',
            verticalAlign: 'bottom',
            x: -10,
            y: -10,
            backgroundColor: 'rgba(255,255,255,0.8)',
            borderColor: '#aaa',
            borderWidth: 1,
            symbolWidth: 25,
        }
    }

    //useTooltip
    if (useTooltip) {
        options.tooltip = {
            enabled: true,
            shared: true,
            useHTML: true,
        }
    }
    // console.log('options', JSON.stringify(options))

    return options
}


async function getCptDepthHcOpt(dataCPT, retKind = '', optParam = {}) {

    //ro
    let ro = getOptReader('w-geo getCptDepthHcOpt', optParam)

    //optBase, optParam非一般物件時不得因展開而使其鍵生效
    let optBase = ro.opt === 'object' ? optParam : {}

    //optParam
    // let groupNameCht = get(optParam, 'groupNameCht', '')
    // let groupNameEng = get(optParam, 'groupNameEng', undefined)
    let xLabelPre = ro('xLabelPre', '', isstr)
    let useXLabelChtAndEng = ro('useXLabelChtAndEng', true, isbol)
    // let xLabelCht = get(optParam, 'xLabelCht', '')
    // let xLabelEng = get(optParam, 'xLabelEng', undefined)
    // let xUnit = get(optParam, 'xUnit', undefined)
    // let xDig = get(optParam, 'xDig', undefined)
    // let xLimMin = get(optParam, 'xLimMin', undefined)
    // let xLimMax = get(optParam, 'xLimMax', undefined)
    let useXYLabelEng = ro('useXYLabelEng', true, isbol)
    let useYLabel = ro('useYLabel', true, isbol)
    let yLabelCht = ro('yLabelCht', '深度', isstr) //海床下深度, 空字串即不顯示
    let yLabelEng = ro('yLabelEng', 'Depth', isstr) //Depth below seabed, 空字串即不顯示
    let yLabelTextSizeCht = ro.num('yLabelTextSizeCht', 12)
    let yLabelTextSizeEng = ro.num('yLabelTextSizeEng', 10)
    let yUnit = ro('yUnit', 'm', isstr)
    let yDig = ro.num('yDig', undefined)
    let yLimMin = ro.num('yLimMin', undefined)
    let yLimMax = ro.num('yLimMax', undefined)

    //groupName
    // let groupName = fmtText(groupNameCht)
    // if (groupNameEng) {
    //     groupName += genHtTextSub(groupNameEng, 10)
    // }

    //legendName
    // let legendName = fmtText(groupNameCht)
    // if (groupNameEng) {
    //     legendName += `(${fmtText(groupNameEng)})`
    // }

    //yLabel
    let yLabel = ''
    if (useYLabel) {
        if (isestr(yLabelCht)) {
            if (isestr(yUnit)) {
                yLabel += genHtText(yLabelCht + genTextParentheses(yUnit), yLabelTextSizeCht)
            }
            else {
                yLabel += genHtText(yLabelCht, yLabelTextSizeCht)
            }
        }
        if (useXYLabelEng && yLabelEng) {
            yLabel += genHtTextSub(yLabelEng + genTextParentheses(yUnit), yLabelTextSizeEng)
        }
    }

    async function core(ltdt, key, optExt = {}) {

        //optExt, 由本函數組裝之內部設定; 先鋪預設值再展開, 使解構只讀自有屬性
        let { xLabelPre, xLabelCht, xLabelEng, xLabelTextSizePre, xLabelTextSizeCht, xLabelTextSizeEng, xUnit } = {
            xLabelPre: '',
            xLabelCht: '',
            xLabelEng: undefined,
            xLabelTextSizePre: 14,
            xLabelTextSizeCht: 12,
            xLabelTextSizeEng: 10,
            xUnit: undefined,
            ...optExt,
        }

        //useXLabelChtAndEng
        if (!useXLabelChtAndEng) {
            xLabelCht = ''
            xLabelEng = ''
        }

        //xLabel
        let xLabel = ''
        if (isestr(xLabelPre)) {
            xLabel += genHtText(xLabelPre, xLabelTextSizePre) + '<br>'
        }
        if (isestr(xLabelCht)) {
            if (isestr(xUnit)) {
                xLabel += genHtText(xLabelCht + genTextParentheses(xUnit), xLabelTextSizeCht)
            }
            else {
                xLabel += genHtText(xLabelCht, xLabelTextSizeCht)
            }
        }
        if (useXYLabelEng && isestr(xLabelEng)) {
            xLabel += genHtTextSub(xLabelEng + genTextParentheses(xUnit), xLabelTextSizeEng)
        }

        //extractLtdtDepthAndData
        let allowNull = true //允許保存null使繪圖曲線有跳點
        let ps = extractLtdtDepthAndData(ltdt, key, allowNull)

        //dataPoints, 先提供本次數據, 日後擴充過去數據
        let dataPoints = [{
            name: '',
            data: ps,
        }]

        //getOption
        let opt = getOption({ ...optBase, ...optExt, dataPoints, xLabel, yUnit, yDig, yLimMin, yLimMax })

        return opt
    }

    //optRes
    let optRes = null
    if (retKind === 'qc') {
        optRes = await core(dataCPT, 'qc', { yLabel, xLabelPre, xLabelCht: '錐尖阻抗 q<sub>c</sub>', xLabelEng: 'Cone resistance', xUnit: 'MPa', xLimMin: 0, xSoftMax: 30, xTickInterval: 10 })
    }
    else if (retKind === 'qt') {
        optRes = await core(dataCPT, 'qt', { yLabel, xLabelPre, xLabelCht: '校正錐尖阻抗 q<sub>t</sub>', xLabelEng: 'Corrected cone resistance', xUnit: 'MPa', xLimMin: 0, xSoftMax: 30 })
    }
    else if (retKind === 'qnet') {
        optRes = await core(dataCPT, 'qnet', { yLabel, xLabelPre, xLabelCht: '淨校正錐尖阻抗 q<sub>net</sub>', xLabelEng: 'Net corrected cone resistance', xUnit: 'MPa', xLimMin: 0, xSoftMax: 30 })
    }
    else if (retKind === 'Qt') {
        optRes = await core(dataCPT, 'Qt', { yLabel, xLabelPre, xLabelCht: '正規化錐尖阻抗 Q<sub>t</sub>', xLabelEng: 'Normalized cone resistance Q<sub>t</sub>', xUnit: '', xLimMin: 0, xLimMax: 150 })
    }
    else if (retKind === 'Qtn') {
        optRes = await core(dataCPT, 'Qtn', { yLabel, xLabelPre, xLabelCht: '正規化錐尖阻抗 Q<sub>tn</sub>', xLabelEng: 'Normalized cone resistance Q<sub>tn</sub>', xUnit: '', xLimMin: 0, xLimMax: 150 })
    }
    else if (retKind === 'fs') {
        optRes = await core(dataCPT, 'fs', { yLabel, xLabelPre, xLabelCht: '摩擦應力 f<sub>s</sub>', xLabelEng: 'Sleeve friction', xUnit: 'MPa', xLimMin: 0, xSoftMax: 1.2, xTickInterval: 0.2 })
    }
    else if (retKind === 'Rf') {
        optRes = await core(dataCPT, 'Rf', { yLabel, xLabelPre, xLabelCht: '摩擦比 R<sub>f</sub>', xLabelEng: 'Friction ratio', xUnit: '%', xLimMin: 0, xSoftMax: 8, xTickInterval: 2 })
    }
    else if (retKind === 'Fr') {
        optRes = await core(dataCPT, 'Fr', { yLabel, xLabelPre, xLabelCht: '正規化摩擦比 F<sub>r</sub>', xLabelEng: 'Normalized friction ratio', xUnit: '%', xLimMin: 0, xSoftMax: 8, xTickInterval: 2 })
    }
    else if (retKind === 'u2') {
        optRes = await core(dataCPT, 'u2', { yLabel, xLabelPre, xLabelCht: '孔隙水壓 u<sub>2</sub>', xLabelEng: 'Pore pressure', xUnit: 'MPa', addStaticPP: true })
    }
    else if (retKind === 'Bq') {
        optRes = await core(dataCPT, 'Bq', { yLabel, xLabelPre, xLabelCht: '超額孔隙水壓比 B<sub>q</sub>', xLabelEng: 'Pore pressure ratio', xUnit: '', xLimMin: -1, xLimMax: 3 })
    }
    else if (retKind === 'rsat') {
        optRes = await core(dataCPT, 'rsat', { yLabel, xLabelPre, xLabelCht: '飽和單位重 γ<sub>sat</sub>', xLabelEng: 'Saturated unit weight', xUnit: 'kN/m³', xLimMin: 16, xLimMax: 22, xTickInterval: 2 })
    }
    else if (retKind === 'Ic') {
        optRes = await core(dataCPT, 'Ic', { yLabel, xLabelPre, xLabelCht: '土壤行為分類指數 I<sub>c</sub>', xLabelEng: 'Soil behaviour type index', xUnit: '', xLimMin: 1, xLimMax: 5, xTickInterval: 1, addIcRanges: true })
    }
    else if (retKind === 'Icn') {
        optRes = await core(dataCPT, 'Icn', { yLabel, xLabelPre, xLabelCht: '土壤行為分類指數 I<sub>cn</sub>', xLabelEng: 'Soil behaviour type index', xUnit: '', xLimMin: 1, xLimMax: 5, xTickInterval: 1, addIcRanges: true })
    }
    else if (retKind === 'Rob:Bq-qt') {
        optRes = await core(dataCPT, 'iRobBqqt', { yLabel, xLabelPre, xLabelCht: 'Robertson B<sub>q</sub>-q<sub>t</sub>', xLabelEng: 'Zone index', xUnit: '', xLimMin: 0, xLimMax: 14, displayDataMode: 'dot point' })
    }
    else if (retKind === 'Rob:Rf-qt') {
        optRes = await core(dataCPT, 'iRobRfqt', { yLabel, xLabelPre, xLabelCht: 'Robertson R<sub>f</sub>-q<sub>t</sub>', xLabelEng: 'Zone index', xUnit: '', xLimMin: 0, xLimMax: 14, displayDataMode: 'dot point' })
    }
    else if (retKind === 'Rob:Bq-Qt') {
        optRes = await core(dataCPT, 'iRobBqQt', { yLabel, xLabelPre, xLabelCht: 'Robertson B<sub>q</sub>-Q<sub>t</sub>', xLabelEng: 'Zone index', xUnit: '', xLimMin: 0, xLimMax: 10, displayDataMode: 'dot point' })
    }
    else if (retKind === 'Rob:Bq-Qtn') {
        optRes = await core(dataCPT, 'iRobBqQtn', { yLabel, xLabelPre, xLabelCht: 'Robertson B<sub>q</sub>-Q<sub>tn</sub>', xLabelEng: 'Zone index', xUnit: '', xLimMin: 0, xLimMax: 10, displayDataMode: 'dot point' })
    }
    else if (retKind === 'Rob:Fr-Qt') {
        optRes = await core(dataCPT, 'iRobFrQt', { yLabel, xLabelPre, xLabelCht: 'Robertson F<sub>r</sub>-Q<sub>t</sub>', xLabelEng: 'Zone index', xUnit: '', xLimMin: 0, xLimMax: 10, displayDataMode: 'dot point' })
    }
    else if (retKind === 'Rob:Fr-Qtn') {
        optRes = await core(dataCPT, 'iRobFrQtn', { yLabel, xLabelPre, xLabelCht: 'Robertson F<sub>r</sub>-Q<sub>tn</sub>', xLabelEng: 'Zone index', xUnit: '', xLimMin: 0, xLimMax: 10, displayDataMode: 'dot point' })
    }
    else if (retKind === 'Ram:Bq-Qt') {
        optRes = await core(dataCPT, 'iRamBqQt', { yLabel, xLabelPre, xLabelCht: 'Ramsey B<sub>q</sub>-Q<sub>t</sub>', xLabelEng: 'Zone index', xUnit: '', xLimMin: 0, xLimMax: 10, displayDataMode: 'dot point' })
    }
    else if (retKind === 'Ram:Fr-Qt') {
        optRes = await core(dataCPT, 'iRamFrQt', { yLabel, xLabelPre, xLabelCht: 'Ramsey F<sub>r</sub>-Q<sub>t</sub>', xLabelEng: 'Zone index', xUnit: '', xLimMin: 0, xLimMax: 10, displayDataMode: 'dot point' })
    }

    if (optRes === null) {
        let ms = [
            {
                name: 'HBF',
                title: 'HBF',
                year: 2017,
            },
            {
                name: 'HBF',
                title: 'HBF',
                year: 2021,
            },
            {
                name: 'NCEER',
                title: 'NCEER',
                year: 1997,
            },
            {
                name: 'Robertson',
                title: 'Robertson',
                year: 2009,
            },
            {
                name: 'Juang',
                title: 'Juang',
                year: 2002,
            },
            {
                name: 'KuAndJuang',
                title: 'Ku & Juang',
                year: 2012,
            },
            {
                name: 'Olsen',
                title: 'Olsen',
                year: 1997,
            },
            {
                name: 'Shibata',
                title: 'Shibata',
                year: 1988,
            },
        ]
        await pmSeries(ms, async (m) => {
            if (retKind === `cpt${m.name}${m.year}-CRR`) {
                optRes = await core(dataCPT, `cpt${m.name}${m.year}-CRR`, { yLabel, xLabelPre, xLabelCht: `${m.title}(${m.year}) CRR`, xLabelEng: 'CRR', xUnit: '', xLimMin: 0, xLimMax: 2 })
            }
            else if (retKind === `cpt${m.name}${m.year}-CSR`) {
                optRes = await core(dataCPT, `cpt${m.name}${m.year}-CSR`, { yLabel, xLabelPre, xLabelCht: `${m.title}(${m.year}) CSR`, xLabelEng: 'CSR', xUnit: '' })
            }
            else if (retKind === `cpt${m.name}${m.year}-FS`) {
                optRes = await core(dataCPT, `cpt${m.name}${m.year}-FS`, { yLabel, xLabelPre, xLabelCht: `${m.title}(${m.year}) FS`, xLabelEng: 'FS', xUnit: '', xLimMin: 0, xLimMax: 2, addFS1: true })
            }
        })
    }

    if (optRes === null) {
        throw new Error(`invalid retKind: must be a supported kind`)
    }

    return optRes
}


export default getCptDepthHcOpt
