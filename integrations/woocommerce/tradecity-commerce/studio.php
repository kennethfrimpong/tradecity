<?php defined('ABSPATH') || exit; ?>
<div class="wrap tc-studio" id="tc-studio" data-search="<?php echo esc_attr(wp_create_nonce('tc_store_search')); ?>">
<header class="tc-head">
<div class="tc-mark" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
  <rect x="2" y="2" width="44" height="44" rx="7" fill="#F6CB66"/>
  <rect x="50" y="2" width="44" height="44" rx="7" fill="#6A478C"/>
  <rect x="2" y="50" width="44" height="44" rx="7" fill="#ABD5B9"/>
  <rect x="50" y="50" width="44" height="44" rx="7" fill="#EAA183"/>
  <g id="symbols">
    <g fill="none" stroke="#352139" stroke-linecap="round" transform="translate(24 24)">
      <path d="M8-8A10.8 10.8 0 1 0 8 8" stroke-width="5"/>
      <path d="M0-14v28" stroke-width="4"/>
    </g>
    <g transform="translate(72 24) rotate(-9)">
      <rect x="-12" y="-12" width="24" height="24" rx="5.5" fill="#FFF0E5"/>
      <g fill="#6A478C">
        <circle cx="-6" cy="-6" r="2.2"/>
        <circle cx="0" cy="0" r="2.2"/>
        <circle cx="6" cy="6" r="2.2"/>
      </g>
    </g>
    <g fill="#1C3A35" transform="translate(24 72)">
      <path d="M-10-12h20l3 7v1a4.3 4.3 0 0 1-8.6.4 4.4 4.4 0 0 1-8.8 0A4.3 4.3 0 0 1-13-4v-1z"/>
      <path d="M-10.5 2h21v10H2.5V5h-5v7h-8z"/>
    </g>
    <g transform="translate(72 72)">
      <path fill="#542B2A" d="M0-12c7.4 0 13 4.9 13 11s-5.6 11-13 11c-1.4 0-2.9-.2-4.2-.6l-7 3.4 1.8-6.2A10.1 10.1 0 0 1-13-1c0-6.1 5.6-11 13-11Z"/>
      <path fill="none" stroke="#EAA183" stroke-linecap="round" stroke-width="3" d="M-5-2H5M-5 3h6"/>
    </g>
  </g>
</svg></div>
<div><h1>TradeCity</h1><span><?php echo esc_html($host); ?></span></div>
<a class="tc-btn" href="<?php echo esc_url($url); ?>" target="_blank" rel="noopener">Open Studio ↗</a>
</header>
<?php $notice=get_option('tc_release_notice',[]); ?>
<div class="tc-msg <?php if(!empty($notice['blocked']))echo 'tc-error'; ?>">
TradeCity Commerce <?php echo esc_html(self::VERSION); ?>
<?php if(!empty($notice['blocked'])||version_compare($notice['latest']??self::VERSION,self::VERSION,'>')): ?>
 · <?php echo !empty($notice['blocked'])?'Release retired. TradeCity checkout is paused.':'Update available.'; ?> Request the replacement ZIP directly from Frimpong Studios and upload it through Plugins → Add Plugin.
<?php endif; ?></div>
<?php if($message): ?><div class="tc-msg <?php if($issue)echo 'tc-error'; ?>" role="alert"><?php echo esc_html($message); ?></div><?php endif; ?>
<?php if(!$connected): ?>
<section class="tc-card tc-welcome">
<div><small>Store setup</small><h2>Bring your shop to TradeCity</h2>
<p>Orders and payments stay with WooCommerce. Choose what visitors see before your storefront goes live.</p>
<a class="tc-btn tc-main" href="<?php echo esc_url($url); ?>" target="_blank" rel="noopener">Request a storefront ↗</a>
</div>
<form method="post">
<?php wp_nonce_field('tc_commerce_settings'); ?>
<h3>Already approved?</h3><p>Open Studio and sign in with your approved email. Each pairing code works once for 10 minutes.</p>
<?php if(self::sandbox()): ?><strong>Sandbox · Live pairing is disabled</strong>
<?php elseif(!$ready): ?><strong>Setup needed</strong><p>Enable HTTPS and pretty permalinks at the domain root. <a href="<?php echo esc_url(admin_url('options-permalink.php')); ?>">Review permalinks</a></p>
<?php else: ?><div class="tc-inline"><input aria-label="Pairing code" type="password" placeholder="Paste pairing code" name="code" autocomplete="off" required maxlength="48"><button name="pair" class="tc-btn tc-main">Connect</button></div>
<?php endif; ?></form></section>
<?php endif; ?>
<div class="tc-grid">
<form method="post" class="tc-card tc-catalog" id="tc-catalog">
<?php wp_nonce_field('tc_commerce_settings'); ?>
<input type="hidden" name="collection" value="<?php echo esc_attr(wp_json_encode($draft)); ?>">
<div class="tc-top"><div><h2>Collection</h2><p>Choose which products appear in your shop.</p></div><button class="tc-btn tc-main" id="tc-save" disabled><?php echo $connected?'Save changes':'Save draft'; ?></button></div>
<noscript>Enable JavaScript to manage this collection.</noscript>
<div class="tc-options">
<?php foreach(['manual'=>'Handpick','category'=>'By category','all'=>'All products'] as $id=>$label): ?>
<label><input type="radio" name="scope" value="<?php echo esc_attr($id); ?>" <?php checked($scope,$id); ?>><span><?php echo esc_html($label); ?></span></label>
<?php endforeach; ?>
</div>
<p id="tc-explain"></p>
<div id="tc-categories" hidden>
<?php if(!is_wp_error($categories))foreach($categories as $category): ?>
<label><input type="checkbox" name="categories[]" value="<?php echo (int)$category->term_id; ?>" <?php checked(in_array($category->term_id,$s['categories']??[],true)); ?>><?php echo esc_html($category->name); ?></label>
<?php endforeach; ?></div>
<div class="tc-toolbar"><input type="search" id="tc-search" placeholder="Find a product" aria-label="Search products"><button type="button" class="tc-btn" id="tc-selected">Selected</button></div>
<div id="tc-results" aria-live="polite"></div>
<div class="tc-foot"><button type="button" id="tc-prev" class="tc-btn">Previous</button><span id="tc-page"></span><button type="button" id="tc-next" class="tc-btn">Next</button></div>
<label id="tc-empty" hidden><input type="checkbox" name="empty"> Save an empty collection</label>
<div class="tc-setting"><h3>Backorders</h3>
<label><input type="checkbox" name="allow" <?php checked(!empty($s['eta'])); ?>> Allow when enabled in WooCommerce</label>
<label id="tc-eta">Dispatch estimate<input type="text" placeholder="Ships in 7–10 days" name="eta" maxlength="100" value="<?php echo esc_attr($s['eta']??''); ?>"></label></div>
</form>
<aside>
<section class="tc-card"><div class="tc-top"><h3>Connection</h3><span class="tc-state <?php if($connected)echo 'tc-good'; ?>"><?php echo $connected?'Paired':'Draft'; ?></span></div>
<?php if($connected): ?>
<dl><dt>Storefront</dt><dd><?php echo esc_html($s['slot']); ?></dd><dt>Last catalog read</dt><dd><?php echo esc_html($last?wp_date('M j · H:i',$last):'Waiting for first sync'); ?></dd>
<dt>Last notification</dt><dd><?php echo esc_html(get_option('tc_commerce_event','Pending')); ?></dd></dl>
<form method="post"><?php wp_nonce_field('tc_commerce_settings'); ?><button class="tc-btn" name="sync">Refresh catalog</button></form>
<p>Check Studio for publication status. Catalog checks also run every five minutes.</p>
<?php else: ?><ol><li>Request a location for this domain.</li><li>Connect with the owner’s code.</li><li>Save your collection for review.</li></ol><?php endif; ?>
</section>
<section class="tc-card"><h3>Checkout</h3><dl>
<dt>Store currency</dt><dd><?php echo esc_html(get_woocommerce_currency()); ?></dd>
<dt>Payment methods</dt><dd><?php echo esc_html($methods?implode(', ',$methods):'No supported gateway enabled'); ?></dd>
</dl><a href="<?php echo esc_url(admin_url('admin.php?page=wc-settings&tab=checkout')); ?>">Review payments ↗</a>
<p>Delivery fees come from your WooCommerce rates. Test each destination before launch.</p>
<a href="<?php echo esc_url(admin_url('admin.php?page=wc-settings&tab=shipping')); ?>">Review shipping ↗</a>
</section>
<section class="tc-card"><h3>Merchandising</h3><p>Use positions 1–10 for featured products. Each position holds one item. Everything else appears in New arrivals.</p><p>Packaging is an illustration. A custom 3D model takes priority when available.</p></section>
<?php if($connected&&empty($s['bridge'])): ?>
<details class="tc-card"><summary>Disconnect store</summary><form method="post">
<?php wp_nonce_field('tc_commerce_settings'); ?>
<p>Finish any pending payments first. Your WooCommerce orders will stay in place.</p>
<label><input type="checkbox" name="confirm_disconnect" required> Remove this storefront from TradeCity</label><p><button name="disconnect" class="tc-btn">Disconnect</button></p></form></details>
<?php endif; ?></aside></div></div>
