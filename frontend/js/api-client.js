/**
 * API Client - Production Version (API Only) - FIXED
 * frontend/js/api-client.js
 * Клиент для взаимодействия с API сервером без демо режима - ИСПРАВЛЕННАЯ ВЕРСИЯ
 */

// ===================================================================
// КОНСТАНТЫ И КОНФИГУРАЦИЯ
// ===================================================================

const API_BASE_URL = 'http://localhost:8000/api';

const ENDPOINTS = {
    AUTH: '/users/auth',
    USER: '/users',
    CASES: '/cases',
    INVENTORY: '/inventory',
    PAYMENTS: '/payments',
    HEALTH: '/health'
};

const REQUEST_CONFIG = {
    TIMEOUT: 15000,
    RETRY_ATTEMPTS: 3,
    RETRY_DELAY: 1000
};

const HTTP_STATUS = {
    OK: 200,
    CREATED: 201,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    SERVER_ERROR: 500
};

// ===================================================================
// ОСНОВНОЙ КЛАСС API КЛИЕНТА
// ===================================================================

class APIClient {
    constructor(baseURL = API_BASE_URL) {
        this.baseURL = baseURL;
        this.currentUser = null;
        this.authToken = null;
        this.isAvailable = false;
        
        // Привязываем методы к контексту
        this.request = this.request.bind(this);
        this.authenticate = this.authenticate.bind(this);
    }

    /**
     * Проверка доступности API сервера
     */
    async checkAvailability() {
        try {
            const response = await fetch(`${this.baseURL}${ENDPOINTS.HEALTH}`, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' },
                signal: AbortSignal.timeout(REQUEST_CONFIG.TIMEOUT)
            });
            
            this.isAvailable = response.ok;
            console.log(`🔗 API ${this.isAvailable ? 'доступен' : 'недоступен'}`);
            
            return this.isAvailable;
            
        } catch (error) {
            console.error('❌ Ошибка проверки API:', error.message);
            this.isAvailable = false;
            return false;
        }
    }

    /**
     * Базовый метод для HTTP запросов
     */
    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        
        const defaultOptions = {
            headers: {
                'Content-Type': 'application/json',
                ...(this.authToken && { 'Authorization': `Bearer ${this.authToken}` })
            },
            signal: AbortSignal.timeout(REQUEST_CONFIG.TIMEOUT)
        };
        
        const requestOptions = { ...defaultOptions, ...options };
        
        for (let attempt = 1; attempt <= REQUEST_CONFIG.RETRY_ATTEMPTS; attempt++) {
            try {
                console.log(`📡 API запрос (попытка ${attempt}): ${requestOptions.method || 'GET'} ${endpoint}`);
                
                const response = await fetch(url, requestOptions);
                
                // Проверяем статус ответа
                if (!response.ok) {
                    await this.handleErrorResponse(response);
                }
                
                const data = await response.json();
                console.log(`✅ API ответ получен: ${endpoint}`);
                
                return data;
                
            } catch (error) {
                console.error(`❌ Ошибка API запроса (попытка ${attempt}):`, error.message);
                
                // Если это последняя попытка, выбрасываем ошибку
                if (attempt === REQUEST_CONFIG.RETRY_ATTEMPTS) {
                    throw new Error(`API недоступен: ${error.message}`);
                }
                
                // Ждем перед повтором
                await this.delay(REQUEST_CONFIG.RETRY_DELAY * attempt);
            }
        }
    }

    /**
     * Обработка ошибок HTTP ответов
     */
    async handleErrorResponse(response) {
        let errorMessage = 'Неизвестная ошибка сервера';
        
        try {
            const errorData = await response.json();
            errorMessage = errorData.detail || errorData.message || errorMessage;
        } catch {
            // Если не удалось разобрать JSON, используем статус
            errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        }
        
        switch (response.status) {
            case HTTP_STATUS.BAD_REQUEST:
                throw new Error(`Неверный запрос: ${errorMessage}`);
            case HTTP_STATUS.UNAUTHORIZED:
                throw new Error('Требуется авторизация');
            case HTTP_STATUS.FORBIDDEN:
                throw new Error('Доступ запрещен');
            case HTTP_STATUS.NOT_FOUND:
                throw new Error('Ресурс не найден');
            case HTTP_STATUS.SERVER_ERROR:
                throw new Error(`Ошибка сервера: ${errorMessage}`);
            default:
                throw new Error(errorMessage);
        }
    }

    /**
     * Задержка выполнения
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // ===================================================================
    // МЕТОДЫ АВТОРИЗАЦИИ
    // ===================================================================

    /**
     * Авторизация пользователя через Telegram WebApp
     */
    async authenticate() {
        console.log('🔐 Начинаем авторизацию...');
        
        try {
            const initData = this.getTelegramInitData();
            
            if (initData) {
                console.log('📱 Авторизация через Telegram WebApp');
                return await this.authWithTelegram(initData);
            } else {
                console.log('🔧 Telegram initData недоступны, используем fallback авторизацию');
                return await this.authWithFallback();
            }
            
        } catch (error) {
            console.error('❌ Ошибка авторизации:', error);
            throw new Error(`Авторизация не удалась: ${error.message}`);
        }
    }

    /**
     * Получение initData от Telegram WebApp
     */
    getTelegramInitData() {
        try {
            if (window.Telegram?.WebApp?.initData) {
                const initData = window.Telegram.WebApp.initData;
                if (initData && initData.trim().length > 0) {
                    return initData;
                }
            }
        } catch (error) {
            console.error('❌ Ошибка получения Telegram initData:', error);
        }
        
        console.warn('⚠️ Telegram WebApp initData недоступны');
        return null;
    }

    /**
     * Авторизация с данными Telegram
     */
    async authWithTelegram(initData) {
        try {
            const response = await this.request(ENDPOINTS.AUTH, {
                method: 'POST',
                body: JSON.stringify({ init_data: initData })
            });
            
            this.currentUser = response.user;
            this.authToken = response.token; // если сервер возвращает токен
            
            console.log('✅ Пользователь авторизован через Telegram:', this.currentUser.first_name);
            console.log('🆔 User ID:', this.currentUser.id);
            
            return this.currentUser;
            
        } catch (error) {
            console.error('❌ Ошибка авторизации с Telegram:', error);
            throw error;
        }
    }

    /**
     * Fallback авторизация для разработки/тестирования
     */
    async authWithFallback() {
        try {
            console.log('🔧 Fallback авторизация...');
            
            // Создаем тестовые данные для отладки
            const fallbackUser = this.createFallbackUser();
            
            // Отправляем fallback данные на сервер
            const response = await this.request(ENDPOINTS.AUTH, {
                method: 'POST',
                body: JSON.stringify({ 
                    init_data: this.createFallbackInitData(fallbackUser)
                })
            });
            
            this.currentUser = response.user || fallbackUser;
            this.authToken = response.token;
            
            console.log('✅ Пользователь авторизован через fallback:', this.currentUser.first_name);
            console.log('🆔 User ID:', this.currentUser.id);
            
            return this.currentUser;
            
        } catch (error) {
            console.error('❌ Ошибка fallback авторизации:', error);
            throw error;
        }
    }

    /**
     * Создание fallback пользователя
     */
    createFallbackUser() {
        // Пытаемся получить данные из Telegram WebApp, если доступны
        let telegramUser = null;
        
        try {
            if (window.Telegram?.WebApp?.initDataUnsafe?.user) {
                telegramUser = window.Telegram.WebApp.initDataUnsafe.user;
            }
        } catch (error) {
            console.warn('⚠️ Не удалось получить данные пользователя из Telegram:', error);
        }
        
        // Создаем fallback данные
        return {
            id: telegramUser?.id || Date.now(), // Используем timestamp как ID для тестирования
            first_name: telegramUser?.first_name || 'Test User',
            last_name: telegramUser?.last_name || '',
            username: telegramUser?.username || 'testuser',
            language_code: telegramUser?.language_code || 'ru',
            is_bot: false,
            // Дополнительные поля для совместимости
            balance_stars: 1000 // Начальный баланс для тестирования
        };
    }

    /**
     * Создание fallback initData
     */
    createFallbackInitData(user) {
        const authDate = Math.floor(Date.now() / 1000);
        
        // Создаем минимальные initData для авторизации
        const userData = {
            id: user.id,
            first_name: user.first_name,
            last_name: user.last_name,
            username: user.username,
            language_code: user.language_code,
            is_bot: false
        };
        
        // Кодируем данные пользователя
        const userParam = `user=${encodeURIComponent(JSON.stringify(userData))}`;
        const authDateParam = `auth_date=${authDate}`;
        
        // Для fallback режима используем простую подпись
        const hash = 'fallback_' + btoa(JSON.stringify(userData)).substr(0, 32);
        
        return `${userParam}&${authDateParam}&hash=${hash}`;
    }

    /**
     * Выход из системы
     */
    logout() {
        this.currentUser = null;
        this.authToken = null;
        console.log('👋 Пользователь вышел из системы');
    }

    // ===================================================================
    // МЕТОДЫ ПОЛЬЗОВАТЕЛЕЙ
    // ===================================================================

    /**
     * Получение информации о пользователе
     */
    async getUser(userId) {
        try {
            return await this.request(`${ENDPOINTS.USER}/${userId}`);
        } catch (error) {
            console.error('❌ Ошибка получения пользователя:', error);
            throw error;
        }
    }

    /**
     * Получение статистики пользователя
     */
    async getUserStats(userId) {
        try {
            return await this.request(`${ENDPOINTS.USER}/${userId}/stats`);
        } catch (error) {
            console.error('❌ Ошибка получения статистики:', error);
            throw error;
        }
    }

    /**
     * Получение профиля пользователя
     */
    async getUserProfile(userId) {
        try {
            return await this.request(`${ENDPOINTS.USER}/${userId}/profile`);
        } catch (error) {
            console.error('❌ Ошибка получения профиля:', error);
            throw error;
        }
    }

    /**
     * Получение рефералов пользователя
     */
    async getUserReferrals(userId) {
        try {
            return await this.request(`${ENDPOINTS.USER}/${userId}/referrals`);
        } catch (error) {
            console.error('❌ Ошибка получения рефералов:', error);
            throw error;
        }
    }

    // ===================================================================
    // МЕТОДЫ КЕЙСОВ
    // ===================================================================

    /**
     * Получение списка всех кейсов
     */
    async getCases() {
        try {
            console.log('📦 Загрузка кейсов...');
            return await this.request(ENDPOINTS.CASES);
        } catch (error) {
            console.error('❌ Ошибка получения кейсов:', error);
            throw error;
        }
    }

    /**
     * Получение информации о конкретном кейсе
     */
    async getCase(caseId) {
        try {
            return await this.request(`${ENDPOINTS.CASES}/${caseId}`);
        } catch (error) {
            console.error('❌ Ошибка получения кейса:', error);
            throw error;
        }
    }

    /**
     * Открытие кейса
     */
    async openCase(caseId, userId) {
        try {
            console.log(`🎁 Открываем кейс ${caseId} для пользователя ${userId}`);
            
            return await this.request(`${ENDPOINTS.CASES}/${caseId}/open`, {
                method: 'POST',
                body: JSON.stringify({ user_id: userId })
            });
        } catch (error) {
            console.error('❌ Ошибка открытия кейса:', error);
            throw error;
        }
    }

    // ===================================================================
    // МЕТОДЫ ИНВЕНТАРЯ
    // ===================================================================

    /**
     * Получение инвентаря пользователя
     */
    async getInventory(userId) {
        try {
            console.log(`📋 Загрузка инвентаря пользователя ${userId}`);
            return await this.request(`${ENDPOINTS.INVENTORY}/${userId}`);
        } catch (error) {
            console.error('❌ Ошибка получения инвентаря:', error);
            throw error;
        }
    }

    /**
     * Получение статистики инвентаря
     */
    async getInventoryStats(userId) {
        try {
            return await this.request(`${ENDPOINTS.INVENTORY}/${userId}/stats`);
        } catch (error) {
            console.error('❌ Ошибка получения статистики инвентаря:', error);
            throw error;
        }
    }

    /**
     * Продажа предмета из инвентаря
     */
    async sellItem(itemId, userId) {
        try {
            console.log(`💰 Продажа предмета ${itemId}`);
            
            return await this.request(`${ENDPOINTS.INVENTORY}/${itemId}/sell`, {
                method: 'POST',
                body: JSON.stringify({ user_id: userId })
            });
        } catch (error) {
            console.error('❌ Ошибка продажи предмета:', error);
            throw error;
        }
    }

    /**
     * Запрос на вывод предмета
     */
    async withdrawItem(itemId, userId) {
        try {
            console.log(`📤 Запрос вывода предмета ${itemId}`);
            
            return await this.request(`${ENDPOINTS.INVENTORY}/${itemId}/withdraw`, {
                method: 'POST',
                body: JSON.stringify({ user_id: userId })
            });
        } catch (error) {
            console.error('❌ Ошибка запроса вывода:', error);
            throw error;
        }
    }

    // ===================================================================
    // МЕТОДЫ ПЛАТЕЖЕЙ
    // ===================================================================

    /**
     * Создание инвойса Telegram Stars
     */
    async createStarsInvoice(userId, starsAmount) {
        try {
            console.log(`⭐ Создание Stars инвойса на ${starsAmount} звезд`);
            
            return await this.request(`${ENDPOINTS.PAYMENTS}/stars/invoice`, {
                method: 'POST',
                body: JSON.stringify({
                    user_id: userId,
                    stars_amount: starsAmount
                })
            });
        } catch (error) {
            console.error('❌ Ошибка создания Stars инвойса:', error);
            throw error;
        }
    }

    /**
     * Создание TON депозита
     */
    async createTonDeposit(userId, tonAmount) {
        try {
            console.log(`💎 Создание TON депозита на ${tonAmount} TON`);
            
            return await this.request(`${ENDPOINTS.PAYMENTS}/ton/deposit`, {
                method: 'POST',
                body: JSON.stringify({
                    user_id: userId,
                    ton_amount: tonAmount
                })
            });
        } catch (error) {
            console.error('❌ Ошибка создания TON депозита:', error);
            throw error;
        }
    }

    /**
     * Получение истории транзакций
     */
    async getTransactionHistory(userId, filter = {}) {
        try {
            const params = new URLSearchParams(filter).toString();
            const endpoint = `${ENDPOINTS.PAYMENTS}/history/${userId}${params ? '?' + params : ''}`;
            
            return await this.request(endpoint);
        } catch (error) {
            console.error('❌ Ошибка получения истории транзакций:', error);
            throw error;
        }
    }

    // ===================================================================
    // УТИЛИТЫ И ВСПОМОГАТЕЛЬНЫЕ МЕТОДЫ
    // ===================================================================

    /**
     * Проверка авторизации пользователя
     */
    isAuthenticated() {
        return !!this.currentUser;
    }

    /**
     * Получение текущего пользователя
     */
    getCurrentUser() {
        return this.currentUser;
    }

    /**
     * Получение ID текущего пользователя
     */
    getCurrentUserId() {
        return this.currentUser?.id;
    }

    /**
     * Проверка доступности сервера
     */
    isServerAvailable() {
        return this.isAvailable;
    }

    /**
     * Обновление пользовательских данных в кэше
     */
    updateUserCache(userData) {
        if (this.currentUser && userData.id === this.currentUser.id) {
            this.currentUser = { ...this.currentUser, ...userData };
            console.log('🔄 Кэш пользователя обновлен');
        }
    }

    // ===================================================================
    // МЕТОДЫ ОТЛАДКИ
    // ===================================================================

    /**
     * Получение информации о состоянии клиента
     */
    getDebugInfo() {
        return {
            baseURL: this.baseURL,
            isAvailable: this.isAvailable,
            isAuthenticated: this.isAuthenticated(),
            currentUser: this.currentUser ? {
                id: this.currentUser.id,
                name: this.currentUser.first_name
            } : null,
            hasAuthToken: !!this.authToken,
            telegramWebAppAvailable: !!(window.Telegram?.WebApp),
            telegramInitDataAvailable: !!this.getTelegramInitData()
        };
    }

    /**
     * Логирование состояния клиента
     */
    logStatus() {
        const info = this.getDebugInfo();
        console.log('🔍 Состояние API клиента:', info);
    }
}

// ===================================================================
// ГЛОБАЛЬНАЯ ИНИЦИАЛИЗАЦИЯ
// ===================================================================

// Создаем глобальный экземпляр API клиента
window.apiClient = new APIClient();

// Автоматическая инициализация при загрузке
document.addEventListener('DOMContentLoaded', async () => {
    try {
        console.log('🚀 Инициализация API клиента...');
        
        // Проверяем доступность API
        await window.apiClient.checkAvailability();
        
        if (window.apiClient.isServerAvailable()) {
            console.log('✅ API клиент готов к работе');
        } else {
            console.error('❌ API сервер недоступен');
        }
        
    } catch (error) {
        console.error('❌ Ошибка инициализации API клиента:', error);
    }
});

// Экспорт для использования в модулях
if (typeof module !== 'undefined' && module.exports) {
    module.exports = APIClient;
}

console.log('✅ API Client загружен (только API режим - ИСПРАВЛЕНО)');