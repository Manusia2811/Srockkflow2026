<?php
require __DIR__.'/../bootstrap.php';apiGuard();
if($_SERVER['REQUEST_METHOD']!=='POST')err('Metode tidak tersedia.',405);
$d=input();$errors=[];
if(!textValid($d['username']??null,80))$errors['username']='Username wajib diisi.';
if(!textValid($d['password']??null,128))$errors['password']='Password wajib diisi.';
if($errors)err('Lengkapi formulir login.',400,$errors);
$user=database()->users->findOne(['username'=>trim($d['username']),'active'=>true]);
if(!$user||!password_verify($d['password'],$user['passwordHash']))err('Username atau password salah.',401);
session_regenerate_id(true);$_SESSION['username']=$user['username'];respond(['ok'=>true]);
