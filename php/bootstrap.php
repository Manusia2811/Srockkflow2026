<?php
declare(strict_types=1);
require __DIR__.'/vendor/autoload.php';
function config(string $key, ?string $default=null): ?string {
  $v=getenv($key); if($v!==false) return $v;
  static $cfg=null; if($cfg===null) $cfg=is_file(__DIR__.'/../.env')?parse_ini_file(__DIR__.'/../.env',false,INI_SCANNER_RAW):[];
  return $cfg[$key]??$default;
}
function database(): MongoDB\Database {
  static $db; return $db??=(new MongoDB\Client(config('MONGODB_URI','mongodb://127.0.0.1:27017')))->selectDatabase(config('MONGODB_DATABASE','stockflow'));
}
function respond(array $d,int $status=200): never {
  http_response_code($status);header('Content-Type: application/json; charset=utf-8');header('Cache-Control: no-store');echo json_encode($d,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);exit;
}
function err(string $message,int $status=400,array $fields=[]):never{respond(['error'=>$message,'fields'=>$fields],$status);}
function input():array {
 if(!str_contains($_SERVER['CONTENT_TYPE']??'','application/json')) err('Gunakan JSON.',415);
 try{$v=json_decode(file_get_contents('php://input'),true,512,JSON_THROW_ON_ERROR);}catch(Throwable $e){err('JSON tidak valid.');}
 if(!is_array($v)||array_is_list($v))err('Data tidak valid.');return $v;
}
function isHttps():bool{
 if(!empty($_SERVER['HTTPS'])&&$_SERVER['HTTPS']!=='off')return true;
 if(strtolower(trim(explode(',',$_SERVER['HTTP_X_FORWARDED_PROTO']??'')[0]))==='https')return true;
 if(str_contains($_SERVER['HTTP_CF_VISITOR']??'','"https"'))return true;
 return false;
}
function startSession():void{
 ini_set('session.use_strict_mode','1');session_set_cookie_params(['httponly'=>true,'secure'=>isHttps(),'samesite'=>'Strict','path'=>'/']);session_start();
}
function protect():void{if(empty($_SESSION['username']))err('Sesi berakhir. Silakan login.',401);}
function originCheck():void{
 if(!in_array($_SERVER['REQUEST_METHOD'],['GET','HEAD'],true)&&isset($_SERVER['HTTP_ORIGIN'])){
 $protocol=isHttps()?'https':'http';
 if($_SERVER['HTTP_ORIGIN']!==$protocol.'://'.($_SERVER['HTTP_HOST']??''))err('Origin tidak diizinkan.',403);
 }}
function textValid(mixed $v,int $max):bool{return is_string($v)&&trim($v)!==''&&strlen(trim($v))<=$max;}
function intValid(mixed $v,int $min,int $max):bool{return is_int($v)&&$v>=$min&&$v<=$max;}
function validateItem(array $d):array{
 $errors=[];foreach(['kode'=>30,'nama'=>100,'kategori'=>50,'satuan'=>30,'lokasi'=>80] as $k=>$max)if(!textValid($d[$k]??null,$max))$errors[$k]='Wajib diisi, maksimal '.$max.' karakter.';
 if(!intValid($d['stok']??null,0,1000000))$errors['stok']='Stok harus bilangan bulat 0–1.000.000.';
 if($errors)err('Periksa input yang ditandai.',400,$errors);
 return ['kode'=>strtoupper(trim($d['kode'])),'nama'=>trim($d['nama']),'kategori'=>trim($d['kategori']),'satuan'=>trim($d['satuan']),'lokasi'=>trim($d['lokasi']),'stok'=>$d['stok']];
}
function apiGuard():void{set_exception_handler(function(Throwable $e){if($e instanceof MongoDB\Driver\Exception\BulkWriteException&&$e->getCode()===11000)err('Kode barang aktif sudah digunakan.',409,['kode'=>'Kode sudah digunakan.']);error_log($e->getMessage());err('Terjadi kesalahan server. Coba lagi.',500);});originCheck();startSession();}
