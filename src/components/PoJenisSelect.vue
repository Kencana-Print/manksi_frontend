<script setup lang="ts">
// Pilihan Jenis PO di title bar form PO Bahan (garmen & MMT).
defineProps<{ modelValue: number | "MMT"; disabled?: boolean }>();
const emit = defineEmits<{ (e: "update:modelValue", v: number | "MMT"): void }>();
const onChange = (e: Event) => {
  const v = (e.target as HTMLSelectElement).value;
  emit("update:modelValue", v === "MMT" ? "MMT" : Number(v));
};
</script>

<template>
  <label class="pj-wrap">
    <span class="pj-lbl">Jenis PO</span>
    <select
      class="pj-sel"
      :value="String(modelValue)"
      :disabled="disabled"
      @change="onChange"
    >
      <option value="1">Greige</option>
      <option value="2">Celup</option>
      <option value="3">Bahan</option>
      <option value="5">Spanduk</option>
      <option value="MMT">MMT</option>
    </select>
  </label>
</template>

<style scoped>
.pj-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: 14px;
}
.pj-lbl {
  font-size: 11px;
  font-weight: 700;
  color: #555;
  white-space: nowrap;
}
.pj-sel {
  height: 26px;
  border: 1px solid #ccc;
  border-radius: 4px;
  padding: 0 6px;
  font-size: 12px;
  background: white;
  outline: none;
}
.pj-sel:disabled {
  background: #f1f1f1;
}
</style>
