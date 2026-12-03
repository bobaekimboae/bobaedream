<template>
  <!-- 없는 주소: 빈 화면 대신 안내 + 인기글 지정으로 돌아가기 -->
  <v-container class="py-10" style="max-width: 560px">
    <h1 class="page-title">찾는 화면이 없어요</h1>
    <p class="muted mt-2 mb-6">주소가 바뀌었거나 아직 만들지 않은 메뉴예요.</p>
    <v-btn color="primary" to="/community/featured">인기글 지정으로 가기</v-btn>
  </v-container>
</template>

<style scoped>
.page-title { font-size: 24px; line-height: 32px; font-weight: 700; margin: 0; }
</style>
