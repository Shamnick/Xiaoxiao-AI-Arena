//go:build unit

package service

import (
	"bytes"
	"encoding/binary"
	"mime/multipart"
	"net/textproto"
	"strings"
	"testing"
)

func TestParseOpenAIAudioSpeechRequest(t *testing.T) {
	body := []byte(`{"model":"eleven_multilingual_v2","input":"你好，世界","voice":"21m00Tcm4TlvDq8ikWAM","response_format":"mp3"}`)
	info, err := ParseOpenAIAudioRequest(OpenAIAudioEndpointSpeech, "application/json", body)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if info.Model != "eleven_multilingual_v2" || info.Voice != "21m00Tcm4TlvDq8ikWAM" {
		t.Fatalf("unexpected model/voice: %+v", info)
	}
	if info.Characters != 5 {
		t.Fatalf("characters = %d, want 5", info.Characters)
	}
}

func TestParseOpenAIAudioSpeechValidation(t *testing.T) {
	cases := []struct {
		name string
		body string
		want string
	}{
		{"not json", "oops", "JSON object"},
		{"missing model", `{"input":"hi","voice":"v"}`, "model is required"},
		{"missing input", `{"model":"m","voice":"v"}`, "input is required"},
		{"missing voice", `{"model":"m","input":"hi"}`, "voice is required"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			_, err := ParseOpenAIAudioRequest(OpenAIAudioEndpointSpeech, "application/json", []byte(tc.body))
			if err == nil || !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("err = %v, want contains %q", err, tc.want)
			}
		})
	}
}

func TestParseOpenAIMusicRequest(t *testing.T) {
	info, err := ParseOpenAIAudioRequest(OpenAIAudioEndpointMusic, "application/json", []byte(`{"model":"music_v2","prompt":"calm piano"}`))
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if info.Model != "music_v2" || info.Input != "calm piano" {
		t.Fatalf("unexpected info: %+v", info)
	}
	if _, err := ParseOpenAIAudioRequest(OpenAIAudioEndpointMusic, "application/json", []byte(`{"model":"music_v2"}`)); err == nil || !strings.Contains(err.Error(), "prompt is required") {
		t.Fatalf("expected prompt error, got %v", err)
	}
}

func testWAV(sampleRate, seconds int) []byte {
	dataSize := sampleRate * 2 * seconds
	var buf bytes.Buffer
	buf.WriteString("RIFF")
	_ = binary.Write(&buf, binary.LittleEndian, uint32(36+dataSize))
	buf.WriteString("WAVE")
	buf.WriteString("fmt ")
	_ = binary.Write(&buf, binary.LittleEndian, uint32(16))
	_ = binary.Write(&buf, binary.LittleEndian, uint16(1))
	_ = binary.Write(&buf, binary.LittleEndian, uint16(1))
	_ = binary.Write(&buf, binary.LittleEndian, uint32(sampleRate))
	_ = binary.Write(&buf, binary.LittleEndian, uint32(sampleRate*2))
	_ = binary.Write(&buf, binary.LittleEndian, uint16(2))
	_ = binary.Write(&buf, binary.LittleEndian, uint16(16))
	buf.WriteString("data")
	_ = binary.Write(&buf, binary.LittleEndian, uint32(dataSize))
	buf.Write(make([]byte, dataSize))
	return buf.Bytes()
}

func TestParseOpenAITranscriptionMultipart(t *testing.T) {
	var body bytes.Buffer
	w := multipart.NewWriter(&body)
	_ = w.WriteField("model", "scribe_v2")
	_ = w.WriteField("language", "zh")
	h := make(textproto.MIMEHeader)
	h.Set("Content-Disposition", `form-data; name="file"; filename="voice.wav"`)
	h.Set("Content-Type", "audio/wav")
	part, _ := w.CreatePart(h)
	_, _ = part.Write(testWAV(16000, 3))
	_ = w.Close()

	info, err := ParseOpenAIAudioRequest(OpenAIAudioEndpointTranscriptions, w.FormDataContentType(), body.Bytes())
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if info.Model != "scribe_v2" {
		t.Fatalf("model = %q", info.Model)
	}
	if info.FileBytes == 0 {
		t.Fatal("expected file bytes")
	}
	if info.AudioDurationSeconds < 2.9 || info.AudioDurationSeconds > 3.1 {
		t.Fatalf("duration = %v, want ~3s", info.AudioDurationSeconds)
	}
}

func TestParseOpenAITranscriptionRejectsNonMultipart(t *testing.T) {
	if _, err := ParseOpenAIAudioRequest(OpenAIAudioEndpointTranscriptions, "application/json", []byte(`{}`)); err == nil {
		t.Fatal("expected error for non-multipart body")
	}
}

func TestAudioUsageFor(t *testing.T) {
	tts := audioUsageFor(OpenAIAudioEndpointSpeech, OpenAIAudioRequestInfo{Characters: 2000}, nil)
	if tts == nil || tts.Mode != "tts" || tts.DurationOrUnits != 0.002 {
		t.Fatalf("tts usage = %+v", tts)
	}
	stt := audioUsageFor(OpenAIAudioEndpointTranscriptions, OpenAIAudioRequestInfo{AudioDurationSeconds: 18}, nil)
	if stt == nil || stt.Mode != "stt" || stt.DurationOrUnits != 0.005 {
		t.Fatalf("stt usage = %+v", stt)
	}
	sttFromResp := audioUsageFor(OpenAIAudioEndpointTranscriptions, OpenAIAudioRequestInfo{AudioDurationSeconds: 99}, []byte(`{"audio_duration_secs":36}`))
	if sttFromResp.DurationOrUnits != 0.01 {
		t.Fatalf("stt resp usage = %+v", sttFromResp)
	}
	music := audioUsageFor(OpenAIAudioEndpointMusic, OpenAIAudioRequestInfo{}, nil)
	if music == nil || music.Mode != "music" || music.DurationOrUnits != 1 {
		t.Fatalf("music usage = %+v", music)
	}
}

func TestAudioEndpointPaths(t *testing.T) {
	for endpoint, want := range map[OpenAIAudioEndpoint]string{
		OpenAIAudioEndpointSpeech:         "/v1/audio/speech",
		OpenAIAudioEndpointTranscriptions: "/v1/audio/transcriptions",
		OpenAIAudioEndpointMusic:          "/v1/music",
	} {
		got, err := openAIAudioEndpointPath(endpoint)
		if err != nil || got != want {
			t.Fatalf("path(%s) = %q, %v; want %q", endpoint, got, err, want)
		}
	}
}

func TestAccountAudioCapabilityRequiresAPIKeyWithBaseURL(t *testing.T) {
	base := &Account{Platform: PlatformOpenAI, Type: AccountTypeAPIKey, Credentials: map[string]any{
		"api_key":  "k",
		"base_url": "https://example.com",
	}}
	if !base.SupportsOpenAIEndpointCapability(OpenAIEndpointCapabilityAudioSpeech) {
		t.Fatal("API key account with base_url should support audio_speech when capabilities are unset")
	}
	withCaps := &Account{Platform: PlatformOpenAI, Type: AccountTypeAPIKey, Credentials: map[string]any{
		"api_key": "k", "base_url": "https://example.com", "openai_capabilities": []string{"audio_speech"},
	}}
	if withCaps.SupportsOpenAIEndpointCapability(OpenAIEndpointCapabilityMusic) {
		t.Fatal("explicit capability set without music should reject music")
	}
	if !withCaps.SupportsOpenAIEndpointCapability(OpenAIEndpointCapabilityAudioSpeech) {
		t.Fatal("explicit capability set should allow audio_speech")
	}
	chatOnly := &Account{Platform: PlatformOpenAI, Type: AccountTypeAPIKey, Credentials: map[string]any{
		"api_key": "k", "base_url": "https://example.com", "openai_capabilities": []string{"chat_completions"},
	}}
	if chatOnly.SupportsOpenAIEndpointCapability(OpenAIEndpointCapabilityAudioSpeech) {
		t.Fatal("chat_completions only account should reject audio_speech")
	}
	oauth := &Account{Platform: PlatformOpenAI, Type: AccountTypeOAuth, Credentials: map[string]any{"api_key": "k"}}
	if oauth.SupportsOpenAIEndpointCapability(OpenAIEndpointCapabilityAudioSpeech) {
		t.Fatal("OAuth account should not accept audio")
	}
}
