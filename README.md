# KINO LUX CAM

실시간 필름 카메라입니다. 사진 편집기가 아니라, 스마트폰 뷰파인더에 3D LUT와 필름 레시피를 60fps로 굽고 오렌지 쿼츠 날짜 스탬프가 들어간 JPEG로 현상합니다.

## 실행

```bash
npm install
npm run dev
```

브라우저에서 연 다음 카메라를 허용하세요. 권한이 없거나 HTTPS가 아니면 화면의 세 가지 중 하나를 고릅니다.

- OS 카메라로 촬영
- 가상 라이브 뷰파인더
- 앨범에서 가져오기 (EXIF 날짜를 스탬프에 넣음)

카메라는 HTTPS 또는 localhost에서만 열립니다. 헤드리스로 파이프라인을 보려면 `/?sim=1` 을 붙이면 가상 뷰파인더로 바로 시작합니다.

프로덕션 빌드(`npm run build && npm start`)는 서비스 워커를 등록합니다. 한 번 연 뒤에는 앱 셸, LUT, 시뮬레이터, 필름 롤이 오프라인에서도 동작합니다. 드라이브 업로드만 네트워크가 필요합니다.

```bash
npm run lint
npm run build
```

## 드라이브

드라이브 탭에 본인 Google OAuth 클라이언트 ID를 넣습니다. 요청 범위는 `https://www.googleapis.com/auth/drive.file` 뿐입니다. 배포 주소와 로컬 개발 주소(`http://localhost:3000`)를 그 클라이언트의 승인된 JavaScript 원본에 등록해야 합니다. 폴더 ID는 선택입니다. 클라이언트 ID와 폴더 ID, 자동 업로드 설정은 이 브라우저의 localStorage에만 저장됩니다.
