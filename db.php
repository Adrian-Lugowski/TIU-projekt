<?php
// db.php - Konfiguracja połączenia z bazą danych

$host = 'localhost';
$db   = 'pc_master_db'; // Nazwa bazy, którą stworzyliśmy w SQL
$user = 'root';         // Domyślny użytkownik w XAMPP
$pass = '';             // Domyślne hasło w XAMPP jest puste
$charset = 'utf8mb4';

$dsn = "mysql:host=$host;dbname=$db;charset=$charset";
$options = [
    PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION, // Pokaż błędy jeśli wystąpią
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,       // Zwracaj dane jako tablice asocjacyjne
    PDO::ATTR_EMULATE_PREPARES   => false,
];

try {
    $pdo = new PDO($dsn, $user, $pass, $options);
    // Jeśli połączenie się uda, nic się nie wyświetli (to dobrze!)
} catch (\PDOException $e) {
    // W przypadku błędu wyświetl komunikat
    throw new \PDOException($e->getMessage(), (int)$e->getCode());
}
?>