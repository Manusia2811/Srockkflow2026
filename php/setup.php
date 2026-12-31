<?php
// Run only via CLI on a new or backed-up database.
require __DIR__.'/bootstrap.php';if(PHP_SAPI!=='cli')exit(1);
$u=config('ADMIN_USERNAME','admin');$p=config('ADMIN_PASSWORD');
if(!$p||strlen($p)<8){fwrite(STDERR,"Set ADMIN_PASSWORD >= 8 karakter.\n");exit(1);}
$db=database();$db->users->createIndex(['username'=>1],['unique'=>true]);
$db->users->updateOne(['username'=>$u],['$setOnInsert'=>['username'=>$u,'passwordHash'=>password_hash($p,PASSWORD_DEFAULT),'active'=>true]],['upsert'=>true]);
$db->barang->updateMany(['deletedAt'=>['$exists'=>false]],['$set'=>['deletedAt'=>null]]);
// Build the replacement index first; if active duplicate codes exist, stop without dropping the old index.
$options=['name'=>'uq_barang_kode_ci_active','unique'=>true,'collation'=>['locale'=>'en','strength'=>2],'partialFilterExpression'=>['deletedAt'=>['$eq'=>null]]];
$db->barang->createIndex(['kode'=>1],$options);
foreach($db->barang->listIndexes() as $i){if($i->getName()==='uq_barang_kode_ci'){$db->barang->dropIndex('uq_barang_kode_ci');break;}}
echo "Setup users, deletedAt, dan indeks unik aktif selesai.\n";
