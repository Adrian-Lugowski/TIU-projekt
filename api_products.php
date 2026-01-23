<?php
// api_products.php
header('Content-Type: application/json'); // Informujemy przeglądarkę, że wysyłamy JSON
require 'db.php'; // Dołączamy połączenie z bazą

try {
    // Zapytanie SQL - pobieramy produkty i nazwę ich kategorii
    $sql = "SELECT p.id, p.name, p.specifications, p.price, p.image_url, c.name as category_name, c.id as category_id 
            FROM products p 
            JOIN categories c ON p.category_id = c.id";
            
    $stmt = $pdo->query($sql);
    $products = $stmt->fetchAll();

    // Zwracamy dane jako JSON
    echo json_encode($products);

} catch (PDOException $e) {
    // W razie błędu zwróć JSON z informacją o błędzie
    echo json_encode(['error' => $e->getMessage()]);
}
?>