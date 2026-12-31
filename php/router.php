<?php
// php -S 127.0.0.1:8000 -t public php/router.php (jalankan dari root)
$p=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH);
if($p==='/') {header('Location: /dashboard.php');exit;}
if(in_array($p,['/style.css','/app.js','/public/style.css','/public/app.js'],true)){$f=str_replace('/public','',$p);header('Content-Type: '.($f==='/style.css'?'text/css':'text/javascript'));readfile(__DIR__.'/../public'.$f);exit;}
if(in_array($p,['/api/login.php','/api/logout.php','/api/session.php','/api/barang.php'],true)){require __DIR__.$p;exit;}
if(in_array($p,['/index.php','/login.php','/dashboard.php','/inventaris.php','/laporan.php','/arsip.php'],true)){header('Content-Type: text/html; charset=utf-8');readfile(__DIR__.'/../public/index.html');exit;}
http_response_code(404);echo 'Tidak ditemukan';
