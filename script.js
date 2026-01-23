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

    // Jeśli jesteśmy na stronie konfiguratora
    if (document.getElementById('products-container')) {
        loadProducts();
        setupFilters(); // Uruchom nasłuchiwanie filtrów i wyszukiwarki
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

// Funkcja pobierająca dane z API (uruchamiana tylko raz)
async function loadProducts() {
    const container = document.getElementById('products-container');
    try {
        const response = await fetch('api_products.php');
        if (!response.ok) throw new Error(`Błąd HTTP: ${response.status}`);
        
        const rawProducts = await response.json();

        // Przetwarzamy dane
        allProductsData = rawProducts.map(product => {
            let catCode = 'other';
            const catName = product.category_name.toLowerCase();
            
            if(catName.includes('karty graficzne')) catCode = 'gpu';
            else if(catName.includes('procesory')) catCode = 'cpu';
            else if(catName.includes('pamięć ram')) catCode = 'ram';
            else if(catName.includes('płyty główne')) catCode = 'mobo';
            else if(catName.includes('dyski')) catCode = 'storage';
            
            return { ...product, catCode: catCode, price: parseFloat(product.price) };
        });

        applyFilters(); // Wyświetl produkty na start

    } catch (error) {
        console.error('Błąd:', error);
        container.innerHTML = `<p style="color: red;">Nie udało się połączyć z bazą danych.</p>`;
    }
}

// Funkcja podpinająca zdarzenia do filtrów i wyszukiwarki
function setupFilters() {
    // 1. Checkboxy i Suwak
    const filterInputs = document.querySelectorAll('aside input');
    filterInputs.forEach(input => {
        input.addEventListener('input', applyFilters);
        input.addEventListener('change', applyFilters);
    });

    // 2. Wyszukiwarka (NOWOŚĆ)
    const searchInput = document.getElementById('site-search');
    if (searchInput) {
        searchInput.addEventListener('input', applyFilters);
    }
}

// Główna logika filtrowania
function applyFilters() {
    // Pobierz zaznaczone opcje
    const checkedCategories = Array.from(document.querySelectorAll('input[name="category"]:checked'))
                                   .map(cb => cb.value);

    const checkedBrands = Array.from(document.querySelectorAll('input[name="brand"]:checked'))
                               .map(cb => cb.value);

    const maxPrice = parseFloat(document.getElementById('price-range').value);
    
    // Pobierz tekst z wyszukiwarki (NOWOŚĆ)
    // Używamy .toLowerCase(), żeby wielkość liter nie miała znaczenia
    const searchInput = document.getElementById('site-search');
    const searchTerm = searchInput ? searchInput.value.toLowerCase().trim() : '';

    // Filtruj tablicę allProductsData
    const filteredProducts = allProductsData.filter(product => {
        // 1. Kategoria
        const categoryMatch = checkedCategories.includes(product.catCode);

        // 2. Producent
        let brandMatch = true;
        if (checkedBrands.length > 0) { // Jeśli cokolwiek zaznaczone, filtrujemy
             // Jeśli lista zaznaczonych jest pełna (czyli wszystko zaznaczone), to też zadziała poprawnie
            const prodNameLower = product.name.toLowerCase();
            brandMatch = checkedBrands.some(brand => {
                if (brand === 'nvidia') return prodNameLower.includes('geforce') || prodNameLower.includes('nvidia');
                if (brand === 'amd') return prodNameLower.includes('radeon') || prodNameLower.includes('ryzen') || prodNameLower.includes('amd');
                if (brand === 'intel') return prodNameLower.includes('core') || prodNameLower.includes('intel') || prodNameLower.includes('arc');
                return false;
            });
            // Jeśli żaden producent nie jest zaznaczony w filtrach, to brandMatch będzie false (zgodnie z logiką checkboxów)
            // Ale jeśli wszystkie są odznaczone, użytkownik może nie chcieć widzieć nic, albo wszystko.
            // Przyjmijmy: jak nic nie zaznaczone w producentach -> nie pokazuj nic (lub pokaż wszystko, zależnie od preferencji). 
            // W obecnym kodzie: jak checkedBrands jest puste, pętla wyżej nie zadziała, ale brandMatch jest true? 
            // NIE. Poprawka logiczna:
            if (checkedBrands.length === 0) brandMatch = false; // Jak odznaczysz wszystkich producentów, nic nie widać
        } else {
             brandMatch = false; // Brak zaznaczonych producentów = brak wyników
        }

        // 3. Cena
        const priceMatch = product.price <= maxPrice;

        // 4. Wyszukiwarka (NOWOŚĆ)
        const searchMatch = product.name.toLowerCase().includes(searchTerm);

        return categoryMatch && brandMatch && priceMatch && searchMatch;
    });

    renderProducts(filteredProducts);
}

// Renderowanie (Wyświetlanie)
function renderProducts(productsToRender) {
    const container = document.getElementById('products-container');
    container.innerHTML = '';

    if (productsToRender.length === 0) {
        container.innerHTML = '<p style="padding: 20px; grid-column: 1/-1; text-align: center;">Brak produktów spełniających kryteria.</p>';
        return;
    }

    productsToRender.forEach(product => {
        const imgSrc = product.image_url ? product.image_url : 'images/placeholder.png';
        const isSelected = currentBuild[product.catCode] && currentBuild[product.catCode].name === product.name;
        const btnText = isSelected ? 'Wybrano' : 'Wybierz do zestawu';
        const btnClass = isSelected ? 'btn-add selected' : 'btn-add';

        const card = document.createElement('article');
        card.className = 'product-card';
        card.innerHTML = `
            <img src="${imgSrc}" alt="${product.name}" class="product-image" onerror="this.src='https://via.placeholder.com/250x150?text=Brak+Zdjecia'">
            <h2 class="product-title">${product.name}</h2>
            <div class="product-specs">${product.specifications}</div>
            <div class="product-price">${product.price.toFixed(2)} zł</div>
            <button class="${btnClass}" onclick="addToBuild('${escapeHtml(product.name)}', ${product.price}, '${product.catCode}', this)">
                ${btnText}
            </button>
        `;
        container.appendChild(card);
    });
}

function addToBuild(name, price, category, btnElement) {
    price = parseFloat(price);
    currentBuild[category] = { name: name, price: price };
    localStorage.setItem('pcMasterBuild', JSON.stringify(currentBuild));
    calculateTotal();
    updateUI();
    applyFilters(); 
}

function updateUI() {
    const buildList = document.getElementById('build-list');
    const totalCostEl = document.getElementById('total-cost');
    const headerSummary = document.getElementById('build-summary');
    const buildPanel = document.getElementById('build-panel');

    if (!buildList || !totalCostEl) return;

    buildList.innerHTML = '';
    let hasItems = false;

    for (const [key, part] of Object.entries(currentBuild)) {
        if (part) {
            hasItems = true;
            const li = document.createElement('li');
            li.innerHTML = `<strong>${key.toUpperCase()}:</strong> ${part.name}`;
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
    tbody.innerHTML = '';

    let hasItems = false;
    const labels = {
        cpu: 'Procesor',
        gpu: 'Karta Graficzna',
        mobo: 'Płyta Główna',
        ram: 'Pamięć RAM',
        storage: 'Dysk'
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

    totalEl.textContent = totalPrice.toFixed(2) + ' zł';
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