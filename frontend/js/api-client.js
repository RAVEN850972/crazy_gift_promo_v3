/**
 * CrazyGift API Client v2.0
 * Компактный и понятный клиент для взаимодействия с backend API
 */

// ========================================
// КОНСТАНТЫ ЭНДПОИНТОВ
// ========================================

const API_CONFIG = {
    BASE_URL: 'http://localhost:8000/api',
    TIMEOUT: 30000,
    MAX_RETRIES: 3
};

const ENDPOINTS = {
    // Системные эндпоинты
    HEALTH: '/health',
    STATS: '/stats',
    
    // Авторизация и пользователи
    AUTH: '/users/auth',
    USER_PROFILE: '/users/{id}/profile',
    USER_BALANCE: '/users/{id}/balance', // Используем profile, так как balance не существует
    USER_STATS: '/users/{id}/stats',
    
    // Кейсы
    CASES_LIST: '/cases',
    CASE_DETAILS: '/cases/{id}',
    CASE_OPEN: '/cases/{id}/open',
    
    // Инвентарь
    INVENTORY: '/inventory/{userId}',
    INVENTORY_SELL: '/inventory/{itemId}/sell',
    INVENTORY_WITHDRAW: '/inventory/{itemId}/withdraw',
    
    // Платежи
    PAYMENT_TON_DEPOSIT: '/payments/ton/deposit',
    PAYMENT_STARS_INVOICE: '/payments/stars/invoice',
    PAYMENT_WEBHOOK_TON: '/payments/webhook/ton',
    PAYMENT_WEBHOOK_TELEGRAM: '/payments/webhook/telegram'
};

// ========================================
// ОСНОВНОЙ API КЛИЕНТ
// ========================================

class CrazyGiftAPI {
    constructor() {
        this.baseUrl = API_CONFIG.BASE_URL;
        this.timeout = API_CONFIG.TIMEOUT;
        this.maxRetries = API_CONFIG.MAX_RETRIES;
        this.currentUser = null;
    }

    // ========================================
    // БАЗОВЫЕ HTTP МЕТОДЫ
    // ========================================

    /**
     * Выполняет HTTP запрос с повторными попытками
     * @param {string} endpoint - Эндпоинт API
     * @param {Object} options - Опции запроса
     * @returns {Promise<Object>} Ответ сервера
     */
    async request(endpoint, options = {}) {
        const url = `${this.baseUrl}${endpoint}`;
        
        // Настройки по умолчанию
        const requestOptions = {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };

        // Попытки с повторами
        for (let attempt = 0; attempt < this.maxRetries; attempt++) {
            try {
                console.log(`🌐 API запрос (попытка ${attempt + 1}): ${options.method || 'GET'} ${url}`);
                
                const response = await fetch(url, requestOptions);
                
                // Обработка ошибок
                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({ message: response.statusText }));
                    throw new Error(`${response.status}: ${errorData.detail || errorData.message}`);
                }
                
                const data = await response.json();
                console.log(`✅ Успешный ответ:`, data);
                return data;
                
            } catch (error) {
                console.warn(`⚠️ Ошибка запроса (попытка ${attempt + 1}):`, error.message);
                
                // Не повторяем при ошибках валидации
                if (error.message.includes('400') || error.message.includes('422')) {
                    throw error;
                }
                
                // Последняя попытка - бросаем ошибку
                if (attempt === this.maxRetries - 1) {
                    throw error;
                }
                
                // Ждем перед повтором
                await this.delay(1000 * (attempt + 1));
            }
        }
    }

    /**
     * Задержка выполнения
     * @param {number} ms - Миллисекунды
     */
    async delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Заменяет параметры в URL (например, /users/{id} -> /users/123)
     * @param {string} endpoint - Эндпоинт с параметрами
     * @param {Object} params - Объект с параметрами
     * @returns {string} Готовый URL
     */
    buildUrl(endpoint, params = {}) {
        let url = endpoint;
        for (const [key, value] of Object.entries(params)) {
            url = url.replace(`{${key}}`, value);
        }
        return url;
    }

    // ========================================
    // АВТОРИЗАЦИЯ
    // ========================================

    /**
     * Авторизует пользователя через Telegram WebApp
     * @returns {Promise<Object>} Данные пользователя
     */
    async authenticate() {
        console.log('🔐 Начинаем авторизацию...');
        
        try {
            // Пытаемся получить данные от Telegram
            const initData = this.getTelegramInitData();
            
            if (initData) {
                console.log('📱 Используем реальные данные Telegram');
                return await this.authWithTelegram(initData);
            } else {
                console.log('🧪 Используем тестовые данные');
                return await this.authWithTestData();
            }
            
        } catch (error) {
            console.error('❌ Ошибка авторизации:', error);
            
            // Fallback на локальные данные
            console.log('🏠 Создаем локального пользователя...');
            return this.createLocalUser();
        }
    }

    /**
     * Получает initData от Telegram WebApp
     * @returns {string|null} initData или null
     */
    getTelegramInitData() {
        if (window.Telegram?.WebApp?.initData) {
            return window.Telegram.WebApp.initData;
        }
        return null;
    }

    /**
     * Авторизация с реальными данными Telegram
     * @param {string} initData - Данные от Telegram
     * @returns {Promise<Object>} Пользователь
     */
    async authWithTelegram(initData) {
        const response = await this.request(ENDPOINTS.AUTH, {
            method: 'POST',
            body: JSON.stringify({ init_data: initData })
        });
        
        this.currentUser = response.user;
        return this.currentUser;
    }

    /**
     * Авторизация с тестовыми данными
     * @returns {Promise<Object>} Пользователь
     */
    async authWithTestData() {
        // Создаем корректные тестовые данные
        const testUser = {
            id: 123456789,
            first_name: "Test",
            last_name: "User",
            username: "testuser",
            language_code: "en"
        };
        
        const authDate = Math.floor(Date.now() / 1000);
        const params = new URLSearchParams({
            auth_date: authDate.toString(),
            user: JSON.stringify(testUser),
            query_id: 'test_query_id',
            hash: 'test_hash'
        });
        
        console.log('📝 Отправляем тестовые данные авторизации');
        
        const response = await this.request(ENDPOINTS.AUTH, {
            method: 'POST',
            body: JSON.stringify({ init_data: params.toString() })
        });
        
        this.currentUser = response.user;
        return this.currentUser;
    }

    /**
     * Создает локального пользователя (fallback)
     * @returns {Object} Локальный пользователь
     */
    createLocalUser() {
        this.currentUser = {
            id: 1,
            telegram_id: 123456789,
            username: 'testuser',
            first_name: 'Test',
            last_name: 'User',
            balance_stars: 1000,
            balance_ton: '0.000000000',
            total_cases_opened: 0,
            created_at: new Date().toISOString()
        };
        
        console.log('✅ Локальный пользователь создан:', this.currentUser);
        return this.currentUser;
    }

    // ========================================
    // ПОЛЬЗОВАТЕЛИ
    // ========================================

    /**
     * Получает профиль пользователя
     * @param {number} userId - ID пользователя
     * @returns {Promise<Object>} Профиль пользователя
     */
    async getUserProfile(userId) {
        const url = this.buildUrl(ENDPOINTS.USER_PROFILE, { id: userId });
        return await this.request(url);
    }

    /**
     * Получает баланс пользователя
     * @param {number} userId - ID пользователя
     * @returns {Promise<Object>} Баланс пользователя
     */
    async getUserBalance(userId) {
        // Используем профиль, так как отдельного эндпоинта баланса нет
        const profile = await this.getUserProfile(userId);
        return {
            balance_stars: profile.balance_stars,
            balance_ton: profile.balance_ton
        };
    }

    /**
     * Получает статистику пользователя
     * @param {number} userId - ID пользователя
     * @returns {Promise<Object>} Статистика
     */
    async getUserStats(userId) {
        const url = this.buildUrl(ENDPOINTS.USER_STATS, { id: userId });
        return await this.request(url);
    }

    // ========================================
    // КЕЙСЫ
    // ========================================

    /**
     * Получает список всех кейсов
     * @returns {Promise<Array>} Список кейсов
     */
    async getCases() {
        console.log('📦 Загружаем кейсы...');
        return await this.request(ENDPOINTS.CASES_LIST);
    }

    /**
     * Получает детали конкретного кейса
     * @param {number} caseId - ID кейса
     * @returns {Promise<Object>} Детали кейса
     */
    async getCaseDetails(caseId) {
        const url = this.buildUrl(ENDPOINTS.CASE_DETAILS, { id: caseId });
        return await this.request(url);
    }

    /**
     * Открывает кейс
     * @param {number} caseId - ID кейса
     * @param {number} userId - ID пользователя
     * @returns {Promise<Object>} Результат открытия
     */
    async openCase(caseId, userId) {
        console.log(`🎁 Открываем кейс ${caseId} для пользователя ${userId}`);
        
        const url = this.buildUrl(ENDPOINTS.CASE_OPEN, { id: caseId });
        return await this.request(url, {
            method: 'POST',
            body: JSON.stringify({ user_id: userId })
        });
    }

    // ========================================
    // ИНВЕНТАРЬ
    // ========================================

    /**
     * Получает инвентарь пользователя
     * @param {number} userId - ID пользователя
     * @returns {Promise<Array>} Список предметов
     */
    async getInventory(userId) {
        console.log(`🎒 Загружаем инвентарь пользователя ${userId}`);
        
        const url = this.buildUrl(ENDPOINTS.INVENTORY, { userId });
        return await this.request(url);
    }

    /**
     * Продает предмет из инвентаря
     * @param {number} itemId - ID предмета
     * @param {number} userId - ID пользователя
     * @returns {Promise<Object>} Результат продажи
     */
    async sellItem(itemId, userId) {
        console.log(`💰 Продаем предмет ${itemId}`);
        
        const url = this.buildUrl(ENDPOINTS.INVENTORY_SELL, { itemId });
        return await this.request(url, {
            method: 'POST',
            body: JSON.stringify({ user_id: userId })
        });
    }

    /**
     * Запрашивает вывод предмета
     * @param {number} itemId - ID предмета
     * @param {number} userId - ID пользователя
     * @returns {Promise<Object>} Результат запроса
     */
    async withdrawItem(itemId, userId) {
        console.log(`📤 Запрос на вывод предмета ${itemId}`);
        
        const url = this.buildUrl(ENDPOINTS.INVENTORY_WITHDRAW, { itemId });
        return await this.request(url, {
            method: 'POST',
            body: JSON.stringify({ user_id: userId })
        });
    }

    // ========================================
    // ПЛАТЕЖИ
    // ========================================

    /**
     * Создает TON депозит
     * @param {number} userId - ID пользователя
     * @param {number} amount - Сумма в TON
     * @returns {Promise<Object>} Данные транзакции
     */
    async createTonDeposit(userId, amount) {
        console.log(`💎 Создаем TON депозит: ${amount} TON`);
        
        return await this.request(ENDPOINTS.PAYMENT_TON_DEPOSIT, {
            method: 'POST',
            body: JSON.stringify({
                user_id: userId,
                amount: amount
            })
        });
    }

    /**
     * Создает инвойс для Telegram Stars
     * @param {number} userId - ID пользователя
     * @param {number} starsAmount - Количество звезд
     * @returns {Promise<Object>} Данные инвойса
     */
    async createStarsInvoice(userId, starsAmount) {
        console.log(`⭐ Создаем Stars инвойс: ${starsAmount} звезд`);
        
        return await this.request(ENDPOINTS.PAYMENT_STARS_INVOICE, {
            method: 'POST',
            body: JSON.stringify({
                user_id: userId,
                stars_amount: starsAmount
            })
        });
    }

    // ========================================
    // СЛУЖЕБНЫЕ МЕТОДЫ
    // ========================================

    /**
     * Проверяет доступность API
     * @returns {Promise<boolean>} Доступен ли API
     */
    async checkHealth() {
        try {
            await this.request(ENDPOINTS.HEALTH);
            console.log('✅ API сервер доступен');
            return true;
        } catch (error) {
            console.warn('❌ API сервер недоступен:', error.message);
            return false;
        }
    }

    /**
     * Получает общую статистику
     * @returns {Promise<Object>} Статистика
     */
    async getStats() {
        return await this.request(ENDPOINTS.STATS);
    }

    /**
     * Получает текущего пользователя
     * @returns {Object|null} Текущий пользователь
     */
    getCurrentUser() {
        return this.currentUser;
    }

    /**
     * Очищает данные текущего пользователя
     */
    logout() {
        this.currentUser = null;
        console.log('👋 Пользователь вышел из системы');
    }
}

// ========================================
// ИНТЕГРАЦИОННЫЕ ФУНКЦИИ
// ========================================

/**
 * Выполняет операцию с fallback на демо режим
 * @param {Function} apiOperation - API операция
 * @param {Function} fallbackOperation - Fallback операция
 * @returns {Promise} Результат операции
 */
async function executeWithFallback(apiOperation, fallbackOperation) {
    try {
        return await apiOperation();
    } catch (error) {
        console.warn('⚠️ API операция провалилась, используем fallback:', error.message);
        return await fallbackOperation();
    }
}

/**
 * Создает глобальный экземпляр API клиента
 */
const api = new CrazyGiftAPI();

// ========================================
// ГЛОБАЛЬНЫЙ ЭКСПОРТ
// ========================================

// Делаем API доступным глобально
window.CrazyGiftAPI = CrazyGiftAPI;
window.api = api;
window.executeWithFallback = executeWithFallback;

// Экспорт для отладки
window.apiDebug = {
    config: API_CONFIG,
    endpoints: ENDPOINTS,
    api: api,
    executeWithFallback: executeWithFallback
};

console.log('✅ CrazyGift API Client v2.0 загружен');
console.log('🔧 Используйте window.api для работы с API');
console.log('🐛 Используйте window.apiDebug для отладки');