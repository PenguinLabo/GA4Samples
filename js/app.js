(function () {
  'use strict';

  var app = angular.module('ga4TestApp', []);

  app.controller('MainController', ['$scope', '$timeout', function ($scope, $timeout) {
    var vm = this;

    vm.measurementId = localStorage.getItem('ga4_measurement_id') || '';
    vm.debugMode = localStorage.getItem('ga4_debug_mode') === 'true';
    vm.gaLoaded = false;
    vm.currentView = 'home';
    vm.eventLog = [];
    vm.cart = [];
    vm.customEventName = 'custom_test_event';

    vm.products = [
      { id: 'SKU_001', name: 'Angular Tシャツ', price: 2500, category: 'Apparel' },
      { id: 'SKU_002', name: 'GA4 マグカップ', price: 1200, category: 'Goods' },
      { id: 'SKU_003', name: 'デバッグ ステッカー', price: 300, category: 'Goods' }
    ];

    vm.contactForm = { name: '', email: '', message: '' };

    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };

    var originalPush = window.dataLayer.push.bind(window.dataLayer);
    window.dataLayer.push = function () {
      var args = Array.prototype.slice.call(arguments);
      var result = originalPush.apply(null, args);
      $timeout(function () {
        args.forEach(function (entry) {
          vm.eventLog.unshift({
            time: new Date().toLocaleTimeString('ja-JP', { hour12: false }),
            data: safeStringify(entry)
          });
        });
        if (vm.eventLog.length > 50) {
          vm.eventLog.length = 50;
        }
      });
      return result;
    };

    function safeStringify(entry) {
      try {
        if (entry && entry.length !== undefined && typeof entry !== 'string') {
          entry = Array.prototype.slice.call(entry);
        }
        return JSON.stringify(entry, null, 2);
      } catch (e) {
        return String(entry);
      }
    }

    vm.saveConfig = function () {
      localStorage.setItem('ga4_measurement_id', vm.measurementId);
      localStorage.setItem('ga4_debug_mode', vm.debugMode);
      vm.loadGA4();
    };

    vm.loadGA4 = function () {
      if (!vm.measurementId || vm.gaLoaded) {
        return;
      }
      var script = document.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(vm.measurementId);
      document.head.appendChild(script);

      gtag('js', new Date());
      gtag('config', vm.measurementId, {
        send_page_view: false,
        debug_mode: vm.debugMode
      });

      vm.gaLoaded = true;
      vm.sendPageView(vm.currentView);
    };

    vm.viewTitle = function (viewName) {
      var titles = {
        home: 'ホーム',
        products: '商品一覧',
        cart: 'カート',
        checkout: 'お会計',
        thankyou: 'サンクスページ',
        contact: 'お問い合わせ',
        custom: 'カスタムイベント'
      };
      return titles[viewName] || viewName;
    };

    vm.sendPageView = function (viewName) {
      if (!vm.gaLoaded) {
        return;
      }
      gtag('event', 'page_view', {
        page_title: vm.viewTitle(viewName),
        page_location: window.location.href.split('#')[0] + '#/' + viewName,
        page_path: '/' + viewName
      });
    };

    vm.navigate = function (viewName) {
      vm.currentView = viewName;
      vm.sendPageView(viewName);
    };

    function toGaItem(p) {
      return {
        item_id: p.id,
        item_name: p.name,
        item_category: p.category,
        price: p.price,
        quantity: 1
      };
    }

    vm.viewItem = function (product) {
      gtag('event', 'view_item', {
        currency: 'JPY',
        value: product.price,
        items: [toGaItem(product)]
      });
    };

    vm.addToCart = function (product) {
      vm.cart.push(product);
      gtag('event', 'add_to_cart', {
        currency: 'JPY',
        value: product.price,
        items: [toGaItem(product)]
      });
    };

    vm.cartTotal = function () {
      return vm.cart.reduce(function (sum, p) { return sum + p.price; }, 0);
    };

    vm.beginCheckout = function () {
      if (vm.cart.length === 0) {
        return;
      }
      gtag('event', 'begin_checkout', {
        currency: 'JPY',
        value: vm.cartTotal(),
        items: vm.cart.map(toGaItem)
      });
      vm.navigate('checkout');
    };

    vm.purchase = function () {
      var transactionId = 'T-' + Date.now();
      gtag('event', 'purchase', {
        transaction_id: transactionId,
        currency: 'JPY',
        value: vm.cartTotal(),
        items: vm.cart.map(toGaItem)
      });
      vm.cart = [];
      vm.navigate('thankyou');
    };

    vm.submitContact = function () {
      gtag('event', 'generate_lead', {
        method: 'contact_form'
      });
      vm.contactForm = { name: '', email: '', message: '' };
      vm.navigate('thankyou');
    };

    vm.fireCustomEvent = function () {
      gtag('event', vm.customEventName || 'custom_test_event', {
        test_param_string: 'hello_ga4',
        test_param_number: 123,
        debug_source: 'ga4-test-site'
      });
    };

    vm.trackGenericClick = function (label) {
      gtag('event', 'button_click', {
        button_text: label,
        view_name: vm.currentView
      });
    };

    vm.clearLog = function () {
      vm.eventLog = [];
    };
  }]);
})();
