<?php
require __DIR__.'/../bootstrap.php';apiGuard();protect();
$c=database()->barang;$m=$_SERVER['REQUEST_METHOD'];$id=$_GET['id']??null;$action=$_GET['action']??null;
if($id!==null){if(!is_string($id)||!preg_match('/^[a-f0-9]{24}$/i',$id))err('ID tidak valid.');$oid=new MongoDB\BSON\ObjectId($id);}
if($m==='GET'&&$id===null){
 $rows=[];foreach($c->find([],['sort'=>['kode'=>1]]) as $x){$rows[]=['id'=>(string)$x['_id'],'kode'=>$x['kode'],'nama'=>$x['nama'],'kategori'=>$x['kategori'],'stok'=>$x['stok'],'satuan'=>$x['satuan'],'lokasi'=>$x['lokasi'],'deletedAt'=>isset($x['deletedAt'])?($x['deletedAt'] instanceof MongoDB\BSON\UTCDateTime?$x['deletedAt']->toDateTime()->format(DATE_ATOM):(string)$x['deletedAt']):null];}respond($rows);
}
if($m==='POST'&&$id===null){$d=validateItem(input());$d['deletedAt']=null;$x=$c->insertOne($d);respond(['id'=>(string)$x->getInsertedId()],201);}
if($m==='PUT'&&$id!==null&&$action===null){$d=validateItem(input());$x=$c->updateOne(['_id'=>$oid,'deletedAt'=>null],['$set'=>$d]);if(!$x->getMatchedCount())err('Barang tidak ditemukan.',404);respond(['ok'=>true]);}
if($m==='PATCH'&&$id!==null&&$action==='stok'){
 $d=input();$delta=$d['delta']??null;if(!intValid($delta,-1000000,1000000)||$delta===0)err('Delta harus bilangan bulat bukan nol.',400,['delta'=>'Masukkan bilangan bulat bukan nol.']);
 $x=$c->updateOne(['_id'=>$oid,'deletedAt'=>null,'stok'=>['$gte'=>max(0,-$delta),'$lte'=>min(1000000,1000000-$delta)]],['$inc'=>['stok'=>$delta]]);
 if(!$x->getMatchedCount())err('Stok tidak cukup, terlalu besar, atau barang tidak ditemukan.',409);respond(['ok'=>true]);
}
if($m==='DELETE'&&$id!==null&&$action===null){$x=$c->updateOne(['_id'=>$oid,'deletedAt'=>null],['$set'=>['deletedAt'=>new MongoDB\BSON\UTCDateTime()]]);if(!$x->getMatchedCount())err('Barang tidak ditemukan.',404);respond(['ok'=>true]);}
if($m==='DELETE'&&$id!==null&&$action==='permanen'){$x=$c->deleteOne(['_id'=>$oid]);if(!$x->getDeletedCount())err('Barang tidak ditemukan.',404);respond(['ok'=>true]);}
if($m==='PATCH'&&$id!==null&&$action==='restore'){$x=$c->updateOne(['_id'=>$oid,'deletedAt'=>['$ne'=>null]],['$set'=>['deletedAt'=>null]]);if(!$x->getMatchedCount())err('Arsip tidak ditemukan.',404);respond(['ok'=>true]);}
err('Metode tidak tersedia.',405);
