// script.js

// 1. Pobieramy stan z localStorage lub tworzymy pusty obiekt
let currentBuild = JSON.parse(localStorage.getItem('pcMasterBuild')) || {
    cpu: null,
    gpu: null,
    ram: null,
    mobo: null,
    storage: null
};

let totalPrice = 0;
let allProductsData = []; // Tutaj przechowamy wszystkie produkty z bazy

document.addEventListener('DOMContentLoaded', () => {
    calculateTotal(); // Przelicz cenę na starcie
    updateUI();       // Zaktualizuj pasek dolny

    // Jeśli jesteśmy na stronie konfiguratora (szukamy kontenera produktów)
    if (document.getElementById('products-container')) {
        loadFiltersAndProducts();
    }

    // Jeśli jesteśmy na stronie podsumowania
    if (document.getElementById('summary-table-body')) {
        loadSummaryPage();
    }
});

function calculateTotal() {
    totalPrice = 0;
    for (const key in currentBuild) {
        if (currentBuild[key]) {
            totalPrice += currentBuild[key].price;
        }
    }
}

// Funkcja ładująca filtry ORAZ produkty
async function loadFiltersAndProducts() {
    const container = document.getElementById('products-container');
    
    try {
        // A. Pobieramy kategorie i producentów do filtrów
        const filtersResponse = await fetch('api_filters.php');
        if (!filtersResponse.ok) throw new Error('Błąd pobierania filtrów');
        const filtersData = await filtersResponse.json();
        
        // Generujemy checkboxy (bez domyślnego zaznaczenia "checked")
        generateFiltersHTML(filtersData.categories, 'filters-categories', 'category');
        generateFiltersHTML(filtersData.producers, 'filters-producers', 'brand');

        // B. Pobieramy produkty
        const productsResponse = await fetch('api_products.php');
        if (!productsResponse.ok) throw new Error('Błąd pobierania produktów');
        const rawProducts = await productsResponse.json();

        // Przetwarzamy dane produktów
        allProductsData = rawProducts.map(product => {
            let catCode = 'other';
            const cid = parseInt(product.category_id);
            
            // Mapowanie ID kategorii na kody używane w konfiguratorze
            if (cid === 1) catCode = 'gpu';      // Karty Graficzne
            else if (cid === 2) catCode = 'cpu'; // Procesory
            else if (cid === 3) catCode = 'ram'; // Pamięć RAM
            else if (cid === 4) catCode = 'storage'; // Dyski
            else if (cid === 5) catCode = 'mobo'; // Płyty Główne
            
            return { 
                ...product, 
                catCode: catCode, 
                price: parseFloat(product.price),
                category_id: parseInt(product.category_id),
                producers_id: parseInt(product.producers_id)
            };
        });

        // Uruchamiamy logikę strony
        setupFilters(); 
        applyFilters(); // Wyświetl produkty na start

    } catch (error) {
        console.error('Błąd:', error);
        if(container) container.innerHTML = `<p style="color: red; text-align:center;">Nie udało się połączyć z bazą danych.</p>`;
    }
}

// Funkcja generująca HTML dla checkboxów
function generateFiltersHTML(items, containerId, inputName) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    container.innerHTML = ''; // Czyścimy tekst "Ładowanie..."

    items.forEach(item => {
        const label = document.createElement('label');
        // Tworzymy checkbox. WAŻNE: Nie dodajemy atrybutu 'checked', aby domyślnie pokazywać wszystko.
        label.innerHTML = `
            <input type="checkbox" name="${inputName}" value="${item.id}"> ${item.name}
        `;
        container.appendChild(label);
    });
}

// Podpinanie zdarzeń do filtrów
function setupFilters() {
    // 1. Checkboxy - używamy delegacji zdarzeń na <aside>, żeby obsłużyć dynamiczne elementy
    const aside = document.querySelector('aside');
    if (aside) {
        aside.addEventListener('change', (e) => {
            if (e.target.tagName === 'INPUT') {
                applyFilters();
            }
        });
        // Obsługa suwaka ceny (event 'input' dla płynnego odświeżania wartości tekstowej)
        const priceRange = document.getElementById('price-range');
        if (priceRange) {
            priceRange.addEventListener('input', (e) => {
                // Aktualizuj wyświetlaną cenę obok suwaka
                e.target.nextElementSibling.value = e.target.value + ' zł';
            });
            // Filtruj dopiero po puszczeniu suwaka (event 'change'), lub na bieżąco ('input') - wybieramy change dla wydajności
            priceRange.addEventListener('change', applyFilters);
        }
    }

    // 2. Wyszukiwarka
    const searchInput = document.getElementById('site-search');
    if (searchInput) {
        searchInput.addEventListener('input', applyFilters);
    }
}

// Główna logika filtrowania
function applyFilters() {
    // Pobierz zaznaczone ID kategorii i producentów
    const checkedCategoryIds = Array.from(document.querySelectorAll('input[name="category"]:checked'))
                                    .map(cb => parseInt(cb.value));

    const checkedProducerIds = Array.from(document.querySelectorAll('input[name="brand"]:checked'))
                                    .map(cb => parseInt(cb.value));

    const maxPriceInput = document.getElementById('price-range');
    const maxPrice = maxPriceInput ? parseFloat(maxPriceInput.value) : 100000;
    
    const searchInput = document.getElementById('site-search');
    const searchTerm = searchInput ? searchInput.value.toLowerCase().trim() : '';

    // Filtruj tablicę allProductsData
    const filteredProducts = allProductsData.filter(product => {
        // 1. Kategoria: Pokaż jeśli lista pusta LUB produkt jest na liście
        const categoryMatch = checkedCategoryIds.length === 0 || checkedCategoryIds.includes(product.category_id);

        // 2. Producent: Pokaż jeśli lista pusta LUB produkt jest na liście
        const brandMatch = checkedProducerIds.length === 0 || checkedProducerIds.includes(product.producers_id);

        // 3. Cena
        const priceMatch = product.price <= maxPrice;

        // 4. Wyszukiwarka
        const searchMatch = product.name.toLowerCase().includes(searchTerm);

        return categoryMatch && brandMatch && priceMatch && searchMatch;
    });

    renderProducts(filteredProducts);
}

// Renderowanie (Wyświetlanie) kafelków
function renderProducts(productsToRender) {
    const container = document.getElementById('products-container');
    if (!container) return;
    
    container.innerHTML = '';

    if (productsToRender.length === 0) {
        container.innerHTML = '<p style="padding: 20px; grid-column: 1/-1; text-align: center;">Brak produktów spełniających kryteria.</p>';
        return;
    }

    productsToRender.forEach(product => {
        const imgSrc = product.image_url ? product.image_url : 'images/placeholder.png';
        // Sprawdzamy czy ten produkt jest już w koszyku
        const isSelected = currentBuild[product.catCode] && currentBuild[product.catCode].name === product.name;
        
        const btnText = isSelected ? 'Wybrano' : 'Wybierz do zestawu';
        const btnClass = isSelected ? 'btn-add selected' : 'btn-add';
        // Jeśli wybrany, blokujemy przycisk (onclick="")
        const btnAction = isSelected ? '' : `onclick="addToBuild('${escapeHtml(product.name)}', ${product.price}, '${product.catCode}', this)"`;

        const card = document.createElement('article');
        card.className = 'product-card';
        card.innerHTML = `
            <img src="${imgSrc}" alt="${product.name}" class="product-image" onerror="this.src='https://via.placeholder.com/250x150?text=Brak+Zdjecia'">
            <h2 class="product-title">${product.name}</h2>
            <div class="product-specs">${product.specifications}</div>
            <div class="product-price">${product.price.toFixed(2)} zł</div>
            <button class="${btnClass}" ${btnAction}>
                ${btnText}
            </button>
        `;
        container.appendChild(card);
    });
}

function addToBuild(name, price, category, btnElement) {
    if (category === 'other') {
        alert("Ten produkt nie pasuje do głównej konfiguracji (nieznana kategoria).");
        return;
    }
    
    price = parseFloat(price);
    // Nadpisujemy element w danej kategorii
    currentBuild[category] = { name: name, price: price };
    
    localStorage.setItem('pcMasterBuild', JSON.stringify(currentBuild));
    calculateTotal();
    updateUI();
    applyFilters(); // Odświeżamy widok, żeby przycisk zmienił się na "Wybrano"
}

function updateUI() {
    const buildList = document.getElementById('build-list');
    const totalCostEl = document.getElementById('total-cost');
    const headerSummary = document.getElementById('build-summary'); // Opcjonalny element w nagłówku
    const buildPanel = document.getElementById('build-panel');

    if (!buildList || !totalCostEl) return;

    buildList.innerHTML = '';
    let hasItems = false;

    // Tłumaczenie kluczy na polski do paska dolnego
    const labels = {
        cpu: 'CPU',
        gpu: 'GPU',
        mobo: 'MOBO',
        ram: 'RAM',
        storage: 'SSD'
    };

    for (const [key, part] of Object.entries(currentBuild)) {
        if (part) {
            hasItems = true;
            const li = document.createElement('li');
            const label = labels[key] || key.toUpperCase();
            li.innerHTML = `<strong>${label}:</strong> ${part.name}`;
            buildList.appendChild(li);
        }
    }

    const formattedPrice = totalPrice.toFixed(2);
    totalCostEl.textContent = formattedPrice;
    if(headerSummary) headerSummary.textContent = `Twój Zestaw (${formattedPrice} zł)`;

    if (hasItems) buildPanel.classList.add('active');
    else buildPanel.classList.remove('active');
}

function loadSummaryPage() {
    const tbody = document.getElementById('summary-table-body');
    const totalEl = document.getElementById('summary-total');
    if (!tbody) return;
    
    tbody.innerHTML = '';

    let hasItems = false;
    const labels = {
        cpu: 'Procesor',
        gpu: 'Karta Graficzna',
        mobo: 'Płyta Główna',
        ram: 'Pamięć RAM',
        storage: 'Dysk SSD'
    };

    for (const [key, part] of Object.entries(currentBuild)) {
        if (part) {
            hasItems = true;
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${labels[key] || key}</td>
                <td>${part.name}</td>
                <td>${part.price.toFixed(2)} zł</td>
                <td><button class="btn-remove" onclick="removeFromBuild('${key}')">Usuń</button></td>
            `;
            tbody.appendChild(row);
        }
    }

    if (!hasItems) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center">Twój koszyk jest pusty. <a href="index.html">Wróć do konfiguratora</a>.</td></tr>';
    }

    if (totalEl) totalEl.textContent = totalPrice.toFixed(2) + ' zł';
}

function removeFromBuild(category) {
    currentBuild[category] = null;
    localStorage.setItem('pcMasterBuild', JSON.stringify(currentBuild));
    calculateTotal();
    loadSummaryPage();
}

function escapeHtml(text) {
    if (!text) return text;
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}