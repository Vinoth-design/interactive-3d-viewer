import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const read=file=>readFileSync('public/models/studio38/'+file)
const load=file=>JSON.parse(readFileSync('src/showroom/studio/'+file+'.json','utf8'))
const {parts,records}=load('geometry')
const {rows}=load('data')
const cache=new Map()
for(const [file,{size,blocks}] of Object.entries(records)){
 const bytes=Buffer.concat(blocks.map(i=>{
 const [part,start,n]=parts[i]
 if(!cache.has(part))cache.set(part,read(part))
 return cache.get(part).subarray(start,start+n)
 }))
 assert.equal(bytes.length,size)
 assert.equal(bytes.toString('ascii',0,4),'glTF')
 assert.equal(bytes.readUInt32LE(8),size)
 const row=rows.find(r=>Object.values(r.assets).some(x=>x.url===file))
 if(row){
 const asset=Object.values(row.assets).find(x=>x.url===file)
 assert.equal(createHash('sha256').update(bytes).digest('hex'),asset.sha256)
 }
}
for(const row of rows){
 assert.ok(records[row.assets.primary.url])
 const f=row.assets.fallback
 assert.equal(createHash('sha256').update(read(f.url)).digest('hex'),f.sha256)
 assert.ok(read(row.id+'-studio.jpg').length>0)
}
console.log(rows.length,'variants,',Object.keys(records).length,'packed GLBs and',rows.length,'fallbacks checked')
