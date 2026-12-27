<template>
  <main class="dark relative flex min-h-[100svh] flex-col justify-end overflow-hidden bg-dark-950 text-white">
    <SilkMark
      class="!absolute inset-0"
      :placement="{ x: 0.4, y: 0.1, scale: 0.6 }"
      :narrow-placement="{ x: 0.12, y: 0.4, scale: 0.34 }"
    />
    <div class="relative mx-auto w-full max-w-7xl px-5 pb-12 sm:px-10 sm:pb-16">
      <p class="font-display text-[clamp(7rem,19vw,17rem)] font-black leading-none tracking-tight text-amber-400">404</p>
      <h1 class="mt-4 text-3xl font-bold sm:text-4xl">{{ t('errors.pageNotFound') }}</h1>
      <p class="mt-3 max-w-md text-lg leading-relaxed text-dark-100">{{ t('errors.pageNotFoundDesc') }}</p>
      <div class="mt-8 flex flex-wrap gap-3">
        <router-link to="/dashboard" class="btn btn-lg bg-amber-400 font-semibold text-dark-950 hover:bg-amber-300">
          {{ t('home.goToDashboard') }}
        </router-link>
        <button type="button" class="btn btn-lg border border-dark-400 text-white hover:border-white" @click="router.back()">
          {{ t('errors.goBack') }}
        </button>
      </div>
    </div>
  </main>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import SilkMark from '@/components/brand/SilkMark.vue'

const { t } = useI18n()
const router = useRouter()
</script>
