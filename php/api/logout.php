<?php
require __DIR__.'/../bootstrap.php';apiGuard();
if($_SERVER['REQUEST_METHOD']!=='POST')err('Metode tidak tersedia.',405);
$_SESSION=[];setcookie(session_name(),'',time()-3600,'/');session_destroy();respond(['ok'=>true]);
