// Pyth Network Price Feed Service
// Real-time price streaming using Pyth's Hermes client

import { HermesClient } from '@pythnetwork/hermes-client';

// Google Stock Price Feed ID
export const GOOGLE_PRICE_ID = '0xe65ff435be42630439c96396653a342829e877e2aafaeaf1a10d0ee5fd2cf3f2';

// Hermes endpoint
const HERMES_ENDPOINT = 'https://hermes.pyth.network';

export interface PythPrice {
  price: number;
  confidence: number;
  timestamp: number;
  expo: number;
}

export interface PriceFeedCallbacks {
  onPrice: (price: PythPrice) => void;
  onError: (error: Error) => void;
  onConnected: () => void;
  onDisconnected: () => void;
}

export class PythPriceFeedService {
  private client: HermesClient;
  private eventSource: EventSource | null = null;
  private priceId: string;
  private callbacks: PriceFeedCallbacks | null = null;
  private isConnected: boolean = false;
  private reconnectTimeout: number | null = null;
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 5;

  constructor(priceId: string = GOOGLE_PRICE_ID) {
    this.client = new HermesClient(HERMES_ENDPOINT, {});
    this.priceId = priceId;
  }

  /**
   * Fetch the latest price (one-time)
   */
  async getLatestPrice(): Promise<PythPrice | null> {
    try {
      const priceUpdates = await this.client.getLatestPriceUpdates([this.priceId]);
      
      if (priceUpdates.parsed && priceUpdates.parsed.length > 0) {
        const parsed = priceUpdates.parsed[0];
        if (!parsed) return null;
        
        const expo = parsed.price.expo;
        const rawPrice = Number(parsed.price.price);
        const rawConf = Number(parsed.price.conf);
        
        return {
          price: rawPrice * Math.pow(10, expo),
          confidence: rawConf * Math.pow(10, expo),
          timestamp: parsed.price.publish_time * 1000, // Convert to ms
          expo,
        };
      }
      return null;
    } catch (error) {
      console.error('Error fetching latest price:', error);
      throw error;
    }
  }

  /**
   * Start streaming real-time price updates
   */
  async startStreaming(callbacks: PriceFeedCallbacks): Promise<void> {
    this.callbacks = callbacks;
    this.reconnectAttempts = 0;
    
    try {
      await this.connect();
    } catch (error) {
      callbacks.onError(error as Error);
    }
  }

  private async connect(): Promise<void> {
    try {
      // Close existing connection if any
      this.closeEventSource();

      this.eventSource = await this.client.getPriceUpdatesStream(
        [this.priceId],
        {
          parsed: true,
          allowUnordered: true,
          benchmarksOnly: false,
        }
      );

      this.eventSource.onopen = () => {
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.callbacks?.onConnected();
      };

      this.eventSource.onmessage = (event: MessageEvent) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.parsed && data.parsed.length > 0) {
            const parsed = data.parsed[0];
            const expo = parsed.price.expo;
            const rawPrice = Number(parsed.price.price);
            const rawConf = Number(parsed.price.conf);
            
            const pythPrice: PythPrice = {
              price: rawPrice * Math.pow(10, expo),
              confidence: rawConf * Math.pow(10, expo),
              timestamp: parsed.price.publish_time * 1000,
              expo,
            };
            
            this.callbacks?.onPrice(pythPrice);
          }
        } catch (error) {
          console.error('Error parsing price update:', error);
        }
      };

      this.eventSource.onerror = (error: Event) => {
        console.error('EventSource error:', error);
        this.isConnected = false;
        this.callbacks?.onDisconnected();
        
        // Attempt reconnection
        this.scheduleReconnect();
      };

    } catch (error) {
      console.error('Error connecting to Pyth:', error);
      this.callbacks?.onError(error as Error);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.callbacks?.onError(new Error('Max reconnection attempts reached'));
      return;
    }

    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }

    const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
    this.reconnectAttempts++;

    this.reconnectTimeout = window.setTimeout(() => {
      console.log(`Attempting reconnection (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);
      this.connect();
    }, delay);
  }

  private closeEventSource(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }

  /**
   * Stop streaming and clean up
   */
  stopStreaming(): void {
    this.closeEventSource();
    
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    
    this.isConnected = false;
    this.callbacks = null;
  }

  /**
   * Check if currently connected
   */
  getIsConnected(): boolean {
    return this.isConnected;
  }

  /**
   * Get the price feed ID
   */
  getPriceId(): string {
    return this.priceId;
  }

  /**
   * Change the price feed ID
   */
  async setPriceId(priceId: string): Promise<void> {
    this.priceId = priceId;
    
    // If streaming, reconnect with new price ID
    if (this.callbacks) {
      await this.connect();
    }
  }
}

// Singleton instance for convenience
let defaultService: PythPriceFeedService | null = null;

export function getPythPriceFeedService(): PythPriceFeedService {
  if (!defaultService) {
    defaultService = new PythPriceFeedService();
  }
  return defaultService;
}

