<?php
require __DIR__.'/../bootstrap.php';apiGuard();protect();
if($_SERVER['REQUEST_METHOD']!=='GET')err('Metode tidak tersedia.',405);
respond(['username'=>$_SESSION['username'],'demo'=>false]);
