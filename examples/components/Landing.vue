<template>
  <div class="wrap">
    <h1>{{ title }}</h1>

    <div class="card">
      <p>Hello <b>{{ user }}</b> 👋</p>

      <p>
        Server-rendered with <code>@vue/server-renderer</code>, then hydrated in
        the browser by DomainEx.
      </p>

      <!-- The counter only works once the page is hydrated on the client. -->
      <button class="pill" @click="count++">
        Clicked {{ count }} time{{ count === 1 ? "" : "s" }}
      </button>

      <div class="row" style="margin-top: 14px">
        <span class="pill">Framework: Vue</span>
        <span class="pill">SSR + Hydration</span>
        <span class="pill">Engine: DomainEx</span>
      </div>
    </div>

    <div class="card">
      <p>Other routes:</p>
      <ul>
        <li><a href="/react">/react</a></li>
        <li><a href="/vanilla">/vanilla</a></li>
      </ul>
    </div>
  </div>
</template>

<script setup>
import { ref } from "vue";

defineProps({
  user: { type: String, default: "Guest" },
  title: { type: String, default: "Vue SSR" },
  // Declared so it isn't applied as a stray fallthrough attribute on the root.
  description: { type: String, default: "" },
});

const count = ref(0);
</script>
