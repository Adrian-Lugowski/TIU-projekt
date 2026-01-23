<?php
header('Content-Type: application/json');
require 'db.php';

try {
    $sql = "SELECT 
                p.id, 
                p.name, 
                p.specifications, 
                p.price, 
                p.image_url, 
                p.category_id,
                c.name as category_name, 
                p.producers_id,
                pr.name as producer_name
            FROM products p 
            JOIN categories c ON p.category_id = c.id
            JOIN producers pr ON p.producers_id = pr.id";
            
    $stmt = $pdo->query($sql);
    $products = $stmt->fetchAll();

    echo json_encode($products);

} catch (PDOException $e) {
    echo json_encode(['error' => $e->getMessage()]);
}
?>