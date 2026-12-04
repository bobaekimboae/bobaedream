<?php

namespace BbCategory\Http\Middleware;

use BbCategory\Support\CategoryError;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * 관리자 API 임시 인증: Authorization: Bearer <CATEGORY_ADMIN_TOKEN>.
 * 토큰이 서버에 없으면 관리자 API 전체를 닫는다. 회원 로그인(Sanctum · admin_role) 연동 때 이 미들웨어만 바꾼다.
 * X-Admin-Name 은 기록(audit)에 남길 작업자 이름(시험용, 브라우저는 한글을 퍼센트 인코딩해 보냄).
 */
class AdminToken
{
    public function handle(Request $request, Closure $next): Response
    {
        $token = (string) config('category.admin_token');
        if ($token === '') throw new CategoryError('관리자 API가 닫혀 있어요. 서버에 관리자 토큰을 설정해 주세요.', 'admin_closed', 503);
        if (! hash_equals($token, (string) $request->bearerToken())) throw new CategoryError('관리자 로그인이 필요해요.', 'unauthenticated', 401);
        $request->attributes->set('actor', mb_substr(trim(rawurldecode((string) $request->header('X-Admin-Name', '관리자'))) ?: '관리자', 0, 30));
        return $next($request);
    }
}
