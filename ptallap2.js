/*
 * d3-lasso.js PLUGIN
 */
(function (global,factory) {
    typeof exports==='object' && typeof module!=='undefined' ? module.exports=factory(require('d3')) :
    typeof define==='function' && define.amd ? define(['d3'],factory) :
    (global.d3=global.d3 || {},global.d3.lasso=factory(global.d3));
}(this,(function (d3) { 'use strict';
    function pointinpolygon(point,polygon) {
        let inside=false;
        for (let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
            const xi=polygon[i][0],yi=polygon[i][1];
            const xj=polygon[j][0], yj=polygon[j][1];
            const intersect=((yi>point[1])!==(yj>point[1])) && (point[0]<(xj-xi)*(point[1]-yi)/(yj-yi)+xi);
            if (intersect) inside=!inside;
        }
        return inside;
    }
    return function () {
        const dispatch=d3.dispatch("start","draw","end");
        let items=d3.selectAll([]);
        let targetarea=d3.select("body");
        let polygon=[];
        let lassop;
        const lasso=function (selection) {
            targetarea=selection;
            const drag=d3.drag()
                .on("start",(event) => {
                    polygon=[];
                    lassop=targetarea.append("path")
                        .attr("class","lasso-path")
                        .attr("fill-rule","evenodd");
                    dispatch.call("start",null,{ event,polygon });
                })
                .on("drag", (event) => {
                    if (event.x==null || event.y==null) {
                        return;
                    }
                    polygon.push([event.x,event.y]);
                    lassop.attr("d","M" + polygon.map(p => p.join(",")).join("L") + "Z");
                    const selected=[];
                    const notSelected=[];
                    items.each(function () {
                        const item=d3.select(this);
                        const g=d3.select(this.parentNode);
                        const transform=g.attr("transform");
                        let tx=0,ty=0;
                        if(transform) {
                            const parts=/translate\(([^,]+),([^)]+)\)/.exec(transform);
                            if(parts) {
                                tx=+parts[1];
                                ty=+parts[2];
                            }
                        }
                        const cx=parseFloat(item.attr("cx"))+tx;
                        const cy=parseFloat(item.attr("cy"))+ty;
                        if (pointinpolygon([event.x, event.y],polygon) || pointinpolygon([cx, cy], polygon)) {
                            selected.push(this);
                            item.classed("selected", true);
                        } else {
                            notSelected.push(this);
                            item.classed("selected", false);
                        }
                    });
                    dispatch.call("draw", null, { event,polygon,selected,notSelected });
                })
                .on("end",(event) => {
                    if (lassop) {
                        lassop.remove();
                        lassop=null;
                    }
                    if (polygon.length < 3) {
                        items.classed("selected", false);
                        dispatch.call("end",null, { event,polygon: [],selected: [],notSelected: items.nodes() });
                    } else {
                        const selected = [];
                        const notSelected = [];
                         items.each(function () {
                            const item=d3.select(this);
                            const g=d3.select(this.parentNode);
                            const transform=g.attr("transform");
                            let tx=0,ty=0;
                            if(transform) {
                                const parts=/translate\(([^,]+),([^)]+)\)/.exec(transform);
                                if(parts) {
                                    tx=+parts[1];
                                    ty=+parts[2];
                                }
                            }
                            const cx=parseFloat(item.attr("cx"))+tx;
                            const cy=parseFloat(item.attr("cy"))+ty;
                            if (pointinpolygon([cx,cy],polygon)) {
                                selected.push(this);
                                item.classed("selected", true);
                            } else {
                                notSelected.push(this);
                                item.classed("selected", false);
                            }
                        });
                        dispatch.call("end", null, { event,polygon,selected: selected,notSelected: notSelected });
                    }
                    polygon=[];
                });
            targetarea.call(drag);
        };
        lasso.items=function (_) {
            return arguments.length ? (items = _, lasso) : items;
        };
        lasso.on=function (type, cb) {
            dispatch.on(type, cb);
            return lasso;
        };
        lasso.targetarea=function(_) {
            return arguments.length ? (targetarea = _, lasso) : targetarea;
        };
        return lasso;
    };
})));

(async () => {
    let alldata=[];
    let quantattr=[];
    let catattr=[];
    let currxattr,curryattr,currcolorattr,currboxplotattr;
    let selectedPoints=[];
    let lasso;
    const colorscale=d3.scaleOrdinal(d3.schemeCategory10);
    const scatterxscale=d3.scaleLinear();
    const scatteryscale=d3.scaleLinear();
    const boxplotxscale=d3.scaleLinear();
    const boxplotyscale=d3.scaleBand();
    const controls=d3.select("#controls");
    const datasetSelect=d3.select("#dataset-select");
    const xSelect=d3.select("#x-select");
    const ySelect=d3.select("#y-select");
    const colorSelect=d3.select("#color-select");
    const boxplotSelect=d3.select("#boxplot-select");
    const plotToggle=d3.select("#plot-toggle");
    plotToggle.on("change",()=>{plotmode=plotToggle.property("value");updateBoxPlot();});
    const selectionCount=d3.select("#selection-count");
    const scatterSvg=d3.select("#scatter-svg");
    const scatterMargin={ top:30,right:100,bottom:60,left:70 };
    let scatterWidth, scatterHeight, scatterInnerWidth, scatterInnerHeight;
    const scatterPlotGroup=scatterSvg.append("g")
        .attr("transform",`translate(${scatterMargin.left},${scatterMargin.top})`);
    const scatterXAxis=scatterPlotGroup.append("g").attr("class","x-axis");
    const scatterYAxis=scatterPlotGroup.append("g").attr("class","y-axis");
    const scatterXLabel=scatterPlotGroup.append("text").attr("class","axis-label x-label");
    const scatterYLabel=scatterPlotGroup.append("text").attr("class","axis-label y-label");
    const scatterLegend=scatterSvg.append("g")
        .attr("class","color-legend");
    const boxplotSvg=d3.select("#boxplot-svg");
    const boxplotmar={ top:20,right:30,bottom:60,left:120 };
    let boxplotWidth,boxplotHeight;
    const boxplotGroup=boxplotSvg.append("g")
        .attr("transform",`translate(${boxplotmar.left},${boxplotmar.top})`);
    const boxplotXAxis=boxplotGroup.append("g").attr("class", "x-axis");
    const boxplotYAxis=boxplotGroup.append("g").attr("class", "y-axis");
    const boxplotXLabel=boxplotGroup.append("text").attr("class", "axis-label x-label");
    async function loadData(url) {
        try {
            const data=await d3.csv(url);
            quantattr=[];
            catattr=[];
            const ignoredCols=['#', 'Name', 'Type 2'];
            const attributes=data.columns.filter(col => !ignoredCols.includes(col));
            for (const attr of attributes) {
                const sampleVal=data.find(d => d[attr] != null && d[attr] !== "")[attr];
                if (sampleVal && !isNaN(parseFloat(sampleVal)) && isFinite(sampleVal)) {
                    quantattr.push(attr);
                    data.forEach(d => {
                        d[attr]=+d[attr];
                    });
                } else if (sampleVal) {
                    catattr.push(attr);
                }
            }
            data.forEach((d, i) => d.uniqueID = i);
            alldata = data;
        } catch (error) {
            console.error("Error loading data:", error);
            alldata = [];
        }
    }
    function updateDropdowns() {
        const quantOptions=[xSelect, ySelect, boxplotSelect];
        quantOptions.forEach(select => {
            select.selectAll("option")
                .data(quantattr)
                .join("option")
                .attr("value", d => d)
                .text(d => d);
        });
        colorSelect.selectAll("option")
            .data(catattr)
            .join("option")
            .attr("value", d => d)
            .text(d => d);
    }
    function clearLasso(triggerUpdate=true) {
        selectedPoints=[];
        scatterPlotGroup.selectAll("circle.scatter-dot")
            .classed("selected", false)
            .classed("deselected", false);
        selectionCount.text("0");
        if (triggerUpdate) {
            updateBoxPlot();
        }
    }
    function updateScatterPlot(isDatasetChange = false) {
        scatterWidth=scatterSvg.node().getBoundingClientRect().width;
        scatterHeight=scatterSvg.node().getBoundingClientRect().height;
        scatterInnerWidth=scatterWidth-scatterMargin.left-scatterMargin.right;
        scatterInnerHeight=scatterHeight-scatterMargin.top-scatterMargin.bottom;
        curraxttr=xSelect.property("value");
        curryattr=ySelect.property("value");
        currcolorattr=colorSelect.property("value");
        scatterxscale
            .domain(d3.extent(alldata, d => d[curraxttr])).nice()
            .range([0, scatterInnerWidth]);
        scatteryscale
            .domain(d3.extent(alldata, d => d[curryattr])).nice()
            .range([scatterInnerHeight, 0]);
        colorscale
            .domain([...new Set(alldata.map(d => d[currcolorattr]))].sort());
        const t = d3.transition().duration(750);
        scatterXAxis
            .attr("transform",`translate(0,${scatterInnerHeight})`)
            .transition(t)
            .call(d3.axisBottom(scatterxscale));
        scatterYAxis
            .transition(t)
            .call(d3.axisLeft(scatteryscale));
        scatterXLabel
            .attr("x",scatterInnerWidth/2)
            .attr("y",scatterInnerHeight+45)
            .text(curraxttr);
        scatterYLabel
            .attr("x",-scatterInnerHeight/2)
            .attr("y",-50)
            .attr("transform","rotate(-90)")
            .text(curryattr);
        const dots=scatterPlotGroup.selectAll("circle.scatter-dot")
            .data(alldata,d => d.uniqueID);
        dots.join(
            enter => enter.append("circle")
                .attr("class","scatter-dot")
                .attr("cx",d => scatterxscale(d[curraxttr]))
                .attr("cy",d => scatteryscale(d[curryattr]))
                .attr("r",0)
                .attr("fill",d => colorscale(d[currcolorattr]))
                .style("opacity",0)
                .call(enter => enter.transition().duration(500).delay((d,i) => i * 0.5)
                    .attr("r",5)
                    .style("opacity",1)
                ),
            update => update
                .call(update => update.transition(t)
                    .attr("cx",d => scatterxscale(d[curraxttr]))
                    .attr("cy",d => scatteryscale(d[curryattr]))
                    .attr("fill",d => colorscale(d[currcolorattr]))
                ),
            exit => exit
                .call(exit => exit.transition().duration(500)
                    .attr("r", 0)
                    .style("opacity", 0)
                    .remove()
                )
        );
        updateLegend();
        initLasso();
    }
    function updateLegend() {
        scatterLegend.attr("transform",`translate(${scatterInnerWidth+scatterMargin.left+10}, ${scatterMargin.top})`);
        const legendItems=scatterLegend.selectAll("g.legend-item")
            .data(colorscale.domain());
        const legendEnter=legendItems.enter()
            .append("g")
            .attr("class","legend-item")
            .attr("transform",(d,i)=>`translate(0,${i*20})`);
        legendEnter.append("rect")
            .attr("x",0)
            .attr("y",0)
            .attr("width",12)
            .attr("height",12)
            .attr("fill",colorscale);
        legendEnter.append("text")
            .attr("x",18)
            .attr("y",11)
            .style("font-size","12px")
            .style("user-select","none")
            .text(d => d);
        const legendUpdate=legendItems.transition().duration(750)
             .attr("transform",(d,i) => `translate(0, ${i * 20})`);
        legendUpdate.select("rect")
            .attr("fill",colorscale);
        legendUpdate.select("text")
            .text(d => d);
        legendItems.exit()
            .transition().duration(750)
            .style("opacity", 0)
            .remove();
    }
    function updateBoxPlot() {
        currboxplotattr=boxplotSelect.property("value");
        if (!currboxplotattr) return;
        boxplotWidth=boxplotSvg.node().getBoundingClientRect().width;
        boxplotHeight=boxplotSvg.node().getBoundingClientRect().height;
        const innerWidth=boxplotWidth - boxplotmar.left - boxplotmar.right;
        const innerHeight=boxplotHeight - boxplotmar.top - boxplotmar.bottom;
        const groups=colorscale.domain();
        const groupedData=d3.group(selectedPoints, d => d[currcolorattr]);
        const boxStats=groups.map(group => {
            const values=(groupedData.get(group) || [])
                .map(d => d[currboxplotattr])
                .sort(d3.ascending);
            if (values.length<5) {
                return { group: group, stats: null, points: values };
            }
            const q1=d3.quantile(values,0.25);
            const median=d3.quantile(values,0.5);
            const q3=d3.quantile(values,0.75);
            const iqr=q3-q1;
            const min=Math.max(d3.min(values), q1-1.5*iqr);
            const max=Math.min(d3.max(values), q3+1.5*iqr);
            const outliers=values.filter(v => v<min || v>max);
            return {
                group: group,
                stats: { q1,median,q3,min,max },
                points: outliers
            };
        });
        boxplotxscale
            .domain(d3.extent(alldata, d => d[currboxplotattr])).nice()
            .range([0,innerWidth]);
        const maxBandwidth=50;
        boxplotyscale
            .domain(groups)
            .range([0,innerHeight])
            .padding(0.2);
        const bandwidth=Math.min(boxplotyscale.bandwidth(),maxBandwidth);
        const yOffset=(boxplotyscale.bandwidth()-bandwidth)/2;
        const t=d3.transition().duration(750);
        boxplotXAxis
            .attr("transform",`translate(0, ${innerHeight})`)
            .transition(t)
            .call(d3.axisBottom(boxplotxscale));
        boxplotYAxis
            .transition(t)
            .call(d3.axisLeft(boxplotyscale))
            .selectAll("text")
            .style("text-anchor", "end");
        boxplotXLabel
            .attr("x",innerWidth/2)
            .attr("y",innerHeight+45)
            .text(currboxplotattr);
        const boxGroups=boxplotGroup.selectAll("g.boxplot-group")
            .data(boxStats,d=>d.group);
        const gEnter=boxGroups.enter()
            .append("g")
            .attr("class","boxplot-group")
            .attr("transform",d => `translate(0, ${boxplotyscale(d.group)+yOffset})`);
        gEnter.append("line")
            .attr("class","boxplot-whisker")
            .attr("y1",bandwidth/2)
            .attr("y2",bandwidth/2)
            .attr("x1",d => d.stats ? boxplotxscale(d.stats.median) : 0)
            .attr("x2",d => d.stats ? boxplotxscale(d.stats.median) : 0);
        gEnter.append("rect")
            .attr("class","boxplot-box")
            .attr("y",0)
            .attr("height",bandwidth)
            .attr("x", d => d.stats ? boxplotxscale(d.stats.median) : 0)
            .attr("width",0)
            .attr("fill",d => colorscale(d.group));
        gEnter.append("line")
            .attr("class","boxplot-median")
            .attr("y1",0)
            .attr("y2",bandwidth)
            .attr("x1",d => d.stats ? boxplotxscale(d.stats.median) : 0)
            .attr("x2",d => d.stats ? boxplotxscale(d.stats.median) : 0);
        const gUpdate=boxGroups.merge(gEnter);
        const tStaggered=gUpdate.transition(t).delay((d, i)=>i*50);
        tStaggered.attr("transform", d => `translate(0, ${boxplotyscale(d.group) + yOffset})`);
        // const tStage1=gUpdate.transition().duration(200).delay((d,i)=>i*50);
        // tStage1.selectAll("circle.boxplot-outlier")
        //     .attr("r", 0).remove();
        const tStage1 = gUpdate.transition().duration(200).delay((d,i)=>i*50);
        tStage1.selectAll("circle.boxplot-outlier, circle.boxplot-point")
        .attr("r", 0).remove();
        const tStage2=gUpdate.transition().duration(400).delay((d,i)=>200+i*50);
        tStage2.select("line.boxplot-whisker")
            .attr("x1",d => d.stats ? boxplotxscale(d.stats.min) : 0)
            .attr("x2",d => d.stats ? boxplotxscale(d.stats.max) : 0)
            .attr("y1",bandwidth/2)
            .attr("y2",bandwidth/2);
        const tStage3 = gUpdate.transition().duration(400).delay((d,i)=>600+i*50);
        tStage3.select("rect.boxplot-box")
            .attr("height",bandwidth)
            .attr("x", d => d.stats ? boxplotxscale(d.stats.q1) : 0)
            .attr("width", d => d.stats ? boxplotxscale(d.stats.q3)-boxplotxscale(d.stats.q1) : 0);
        tStage3.select("line.boxplot-median")
            .attr("y1", 0)
            .attr("y2", bandwidth)
            .attr("x1", d => d.stats ? boxplotxscale(d.stats.median) : 0)
            .attr("x2", d => d.stats ? boxplotxscale(d.stats.median) : 0);
        gUpdate.selectAll("circle.plot-point")
            .data(d => d.points.map(p => ({ group: d.group,value: p })))
            .join("circle")
            .attr("class",d => d.stats ? "boxplot-outlier" : "boxplot-point")
            .attr("cy",bandwidth/2)
            .attr("cx", d => boxplotxscale(d.value))
            .attr("fill", d => colorscale(d.group))
            .attr("r",0)
            .transition().duration(300).delay((d,i) => 1000+i*10)
            .attr("r",3);
        const gExit=boxGroups.exit();
        gExit.transition().duration(200)
            .selectAll("circle.boxplot-outlier,circle.boxplot-point")
            .attr("r", 0).remove();
        const tExitShrink = gExit.transition().duration(500).delay((d,i) => 200+i*50);
        tExitShrink.select("line.boxplot-whisker")
            .attr("x1", d => d.stats ? boxplotxscale(d.stats.median) : 0)
            .attr("x2", d => d.stats ? boxplotxscale(d.stats.median) : 0);
        tExitShrink.select("rect.boxplot-box")
            .attr("x", d => d.stats ? boxplotxscale(d.stats.median) : 0)
            .attr("width", 0);
        tExitShrink.select("line.boxplot-median")
            .attr("x1", d => d.stats ? boxplotxscale(d.stats.median) : 0)
            .attr("x2", d => d.stats ? boxplotxscale(d.stats.median) : 0);
        tExitShrink.remove();
    }
    function initLasso() {
        scatterSvg.on(".drag", null);
        lasso = d3.lasso()
            .items(scatterPlotGroup.selectAll("circle.scatter-dot"))
            .targetarea(scatterSvg)
            .on("start", () => {
                scatterPlotGroup.selectAll("circle.scatter-dot")
                    .classed("selected",false)
                    .classed("deselected",false);
            })
            .on("draw", (info) => {
                info.notSelected.forEach(d => d3.select(d).classed("deselected",true));
                info.selected.forEach(d => d3.select(d).classed("deselected",false));
            })
            .on("end", (info) => {
                if (info.polygon.length<3) {
                    clearLasso(true);
                    return;
                }
                selectedPoints = info.selected.map(d => d3.select(d).data()[0]);
                info.notSelected.forEach(d => {
                    d3.select(d).classed("selected",false).classed("deselected",true);
                });
                info.selected.forEach(d => {
                    d3.select(d).classed("selected",true).classed("deselected",false);
                });
                selectionCount.text(selectedPoints.length);
                updateBoxPlot();
            });
        scatterSvg.call(lasso);
    }
    async function onDatasetChange() {
        const url = datasetSelect.property("value");
        await loadData(url);
        updateDropdowns();
        updateScatterPlot(true);
        clearLasso(true);
    }
    
    function onControlChange() {
        updateScatterPlot(false);
        clearLasso(true);
    }
    datasetSelect.on("change",onDatasetChange);
    xSelect.on("change",onControlChange);
    ySelect.on("change",onControlChange);
    colorSelect.on("change",onControlChange);
    boxplotSelect.on("change",onControlChange);
    await onDatasetChange();
})();