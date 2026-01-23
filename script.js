// Stan aplikacji - przechowuje wybrane części zestawu
let currentBuild = {
    cpu: null,
    gpu: null,
    ram: null,
    mobo: null,
    storage: null
};

let totalPrice = 0;

// Uruchom pobieranie po załadowaniu strony
document.addEventListener('DOMContentLoaded', () => {
    loadProducts();
});

/**
 * Funkcja pobierająca produkty z API PHP
 */
async function loadProducts() {
    const container = document.getElementById('products-container');

    try {
        // Połączenie z Twoim backendem PHP
        const response = await fetch('api_products.php');
        
        if (!response.ok) {
            throw new Error(`Błąd HTTP: ${response.status}`);
        }

        const products = await response.json();

        // Jeśli w bazie są produkty, wyczyść komunikat "Ładowanie..."
        if (products.length > 0) {
            container.innerHTML = '';
        } else {
            container.innerHTML = '<p>Brak produktów w bazie danych.</p>';
            return;
        }

        // Generowanie HTML dla każdego produktu
        products.forEach(product => {
            // Mapowanie nazw kategorii z bazy SQL na kody używane w logice JS
            let catCode = 'other';
            const catName = product.category_name.toLowerCase();
            
            if(catName.includes('karty graficzne')) catCode = 'gpu';
            else if(catName.includes('procesory')) catCode = 'cpu';
            else if(catName.includes('pamięć ram')) catCode = 'ram';
            else if(catName.includes('płyty główne')) catCode = 'mobo';
            else if(catName.includes('dyski')) catCode = 'storage';

            // Tworzenie elementu karty
            const card = document.createElement('article');
            card.className = 'product-card';
            
            // Obsługa braku zdjęcia (placeholder)
            const imgSrc = product.image_url ? product.image_url : 'images/placeholder.png';

            card.innerHTML = `
                <img src="${imgSrc}" alt="${product.name}" class="product-image" onerror="this.src='https://via.placeholder.com/250x150?text=Brak+Zdjecia'">
                <h2 class="product-title">${product.name}</h2>
                <div class="product-specs">${product.specifications}</div>
                <div class="product-price">${parseFloat(product.price).toFixed(2)} zł</div>
                <button class="btn-add" onclick="addToBuild('${escapeHtml(product.name)}', ${product.price}, '${catCode}')">
                    Wybierz do zestawu
                </button>
            `;
            container.appendChild(card);
        });

    } catch (error) {
        console.error('Błąd:', error);
        container.innerHTML = `<p style="color: red; grid-column: 1/-1; text-align: center;">
            Nie udało się połączyć z bazą danych.<br>
            Upewnij się, że serwer XAMPP/Apache jest włączony i plik api_products.php istnieje.
        </p>`;
    }
}

/**
 * Funkcja dodająca produkt do wirtualnego zestawu
 */
function addToBuild(name, price, category) {
    price = parseFloat(price);

    // Sprawdź czy kategoria jest obsługiwana
    if (currentBuild.hasOwnProperty(category)) {
        
        // Jeśli w tej kategorii już coś jest, odejmij starą cenę (wymiana części)
        if (currentBuild[category]) {
            totalPrice -= currentBuild[category].price;
        }

        // Zapisz nowy wybór
        currentBuild[category] = { name: name, price: price };
        totalPrice += price;

        updateUI();
        
        // Opcjonalnie: Log w konsoli dla testów
        console.log(`Zaktualizowano kategorię ${category}: ${name}`);
    } else {
        console.warn("Nieznana kategoria produktu: " + category);
    }
}

/**
 * Aktualizacja paska podsumowania i nagłówka
 */
function updateUI() {
    const buildList = document.getElementById('build-list');
    const totalCostEl = document.getElementById('total-cost');
    const headerSummary = document.getElementById('build-summary');
    const buildPanel = document.getElementById('build-panel');

    buildList.innerHTML = '';
    let hasItems = false;

    // Przejdź przez wybrane części i wyświetl je na pasku
    for (const [key, part] of Object.entries(currentBuild)) {
        if (part) {
            hasItems = true;
            const li = document.createElement('li');
            li.innerHTML = `<strong>${key.toUpperCase()}:</strong> ${part.name}`;
            buildList.appendChild(li);
        }
    }

    // Formatowanie ceny
    const formattedPrice = totalPrice.toFixed(2);
    totalCostEl.textContent = formattedPrice;
    headerSummary.textContent = `Twój Zestaw (${formattedPrice} zł)`;

    // Pokaż panel jeśli są jakieś elementy
    if (hasItems) {
        buildPanel.classList.add('active');
    }
}

// Pomocnicza funkcja do bezpiecznego wyświetlania tekstu (zapobieganie XSS przy nazwach produktów)
function escapeHtml(text) {
    if (!text) return text;
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}