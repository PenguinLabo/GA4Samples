import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DecimalPipe } from '@angular/common';

declare global {
  interface Window {
    dataLayer: any[];
    gtag: (...args: any[]) => void;
  }
}

interface Product {
  id: string;
  name: string;
  price: number;
  category: string;
}

interface LogEntry {
  time: string;
  data: string;
}

@Component({
  selector: 'app-root',
  imports: [FormsModule, DecimalPipe],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  measurementId = localStorage.getItem('ga4_measurement_id') || '';
  debugMode = localStorage.getItem('ga4_debug_mode') === 'true';
  gaLoaded = signal(false);
  currentView = signal('home');
  eventLog = signal<LogEntry[]>([]);
  cart = signal<Product[]>([]);
  customEventName = 'custom_test_event';

  products: Product[] = [
    { id: 'SKU_001', name: 'Angular Tシャツ', price: 2500, category: 'Apparel' },
    { id: 'SKU_002', name: 'GA4 マグカップ', price: 1200, category: 'Goods' },
    { id: 'SKU_003', name: 'デバッグ ステッカー', price: 300, category: 'Goods' }
  ];

  contactForm = { name: '', email: '', message: '' };

  constructor() {
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };

    const originalPush = window.dataLayer.push.bind(window.dataLayer);
    window.dataLayer.push = (...args: any[]): number => {
      const result = originalPush(...args);
      const entries = args.map((entry) => ({
        time: new Date().toLocaleTimeString('ja-JP', { hour12: false }),
        data: this.safeStringify(entry)
      }));
      this.eventLog.update((log) => [...entries, ...log].slice(0, 50));
      return result;
    };
  }

  private safeStringify(entry: any): string {
    try {
      if (entry && entry.length !== undefined && typeof entry !== 'string') {
        entry = Array.prototype.slice.call(entry);
      }
      return JSON.stringify(entry, null, 2);
    } catch {
      return String(entry);
    }
  }

  saveConfig(): void {
    localStorage.setItem('ga4_measurement_id', this.measurementId);
    localStorage.setItem('ga4_debug_mode', String(this.debugMode));
    this.loadGA4();
  }

  loadGA4(): void {
    if (!this.measurementId || this.gaLoaded()) {
      return;
    }
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(this.measurementId);
    document.head.appendChild(script);

    window.gtag('js', new Date());
    window.gtag('config', this.measurementId, {
      send_page_view: false,
      debug_mode: this.debugMode
    });

    this.gaLoaded.set(true);
    this.sendPageView(this.currentView());
  }

  viewTitle(viewName: string): string {
    const titles: Record<string, string> = {
      home: 'ホーム',
      products: '商品一覧',
      cart: 'カート',
      checkout: 'お会計',
      thankyou: 'サンクスページ',
      contact: 'お問い合わせ',
      custom: 'カスタムイベント',
      uiaction: 'UI操作トラッキング'
    };
    return titles[viewName] || viewName;
  }

  sendPageView(viewName: string): void {
    if (!this.gaLoaded()) {
      return;
    }
    window.gtag('event', 'page_view', {
      page_title: this.viewTitle(viewName),
      page_location: window.location.href.split('#')[0] + '#/' + viewName,
      page_path: '/' + viewName
    });
  }

  navigate(viewName: string): void {
    this.currentView.set(viewName);
    this.sendPageView(viewName);
  }

  private toGaItem(p: Product) {
    return {
      item_id: p.id,
      item_name: p.name,
      item_category: p.category,
      price: p.price,
      quantity: 1
    };
  }

  viewItem(product: Product): void {
    window.gtag('event', 'view_item', {
      currency: 'JPY',
      value: product.price,
      items: [this.toGaItem(product)]
    });
  }

  addToCart(product: Product): void {
    this.cart.update((cart) => [...cart, product]);
    window.gtag('event', 'add_to_cart', {
      currency: 'JPY',
      value: product.price,
      items: [this.toGaItem(product)]
    });
  }

  cartTotal(): number {
    return this.cart().reduce((sum, p) => sum + p.price, 0);
  }

  beginCheckout(): void {
    if (this.cart().length === 0) {
      return;
    }
    window.gtag('event', 'begin_checkout', {
      currency: 'JPY',
      value: this.cartTotal(),
      items: this.cart().map((p) => this.toGaItem(p))
    });
    this.navigate('checkout');
  }

  purchase(): void {
    const transactionId = 'T-' + Date.now();
    window.gtag('event', 'purchase', {
      transaction_id: transactionId,
      currency: 'JPY',
      value: this.cartTotal(),
      items: this.cart().map((p) => this.toGaItem(p))
    });
    this.cart.set([]);
    this.navigate('thankyou');
  }

  submitContact(): void {
    window.gtag('event', 'generate_lead', {
      method: 'contact_form'
    });
    this.contactForm = { name: '', email: '', message: '' };
    this.navigate('thankyou');
  }

  fireCustomEvent(): void {
    window.gtag('event', this.customEventName || 'custom_test_event', {
      test_param_string: 'hello_ga4',
      test_param_number: 123,
      debug_source: 'ga4-test-site'
    });
  }

  trackGenericClick(label: string): void {
    window.gtag('event', 'button_click', {
      button_text: label,
      view_name: this.currentView()
    });
  }

  clearLog(): void {
    this.eventLog.set([]);
  }
}
