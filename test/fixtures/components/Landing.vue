<template>
  <div class="landing">
    <h1>{{ title }}</h1>
    <p>Hi {{ user }}</p>
  </div>
</template>

<script setup>
defineProps({
  user: { type: String, default: "Guest" },
  title: { type: String, default: "Vue SSR" },
});
</script>
