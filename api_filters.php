<?php
header('Content-Type: application/json');
require 'db.php';

try {
    $stmtCat = $pdo->query("SELECT id, name FROM categories ORDER BY name ASC");
    $categories = $stmtCat->fetchAll();

    $stmtProd = $pdo->query("SELECT id, name FROM producers ORDER BY name ASC");
    $producers = $stmtProd->fetchAll();

    echo json_encode([
        'categories' => $categories,
        'producers' => $producers
    ]);

} catch (PDOException $e) {
    echo json_encode(['error' => $e->getMessage()]);
}
?>