import { useState, useRef, useCallback } from "react";

export const useScreenRecorder = () => {
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const stopRecording = useCallback(() => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
  }, []);

  const startRecording = async () => {
    try {
      // 1. 获取屏幕画面流 (包含系统音频)
      // 使用类型断言绕过 TypeScript 检查，以便使用 Chrome 特有的属性
      const displayMediaOptions = {
        video: {
          displaySurface: "browser", // 提示浏览器优先选择当前标签页
        },
        audio: true, // 尝试捕获系统音频
        selfBrowserSurface: "include", // 允许录制当前标签页
        preferCurrentTab: true, // Chrome 实验性属性：优先选中当前标签页
        systemAudio: "include", // 尝试捕获系统音频
        surfaceSwitching: "include",
        monitorTypeSurfaces: "include",
      } as any;

      const displayStream = await navigator.mediaDevices.getDisplayMedia(displayMediaOptions);

      // 2. 获取麦克风音频流
      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      });

      // 3. 合并流：屏幕视频 + 系统音频 + 麦克风音频
      // 注意：getDisplayMedia 可能返回多个音轨（系统音频），getUserMedia 返回一个音轨（麦克风）
      // 我们需要把所有这些音轨都加入到新流中
      const tracks = [
        ...displayStream.getVideoTracks(),
        ...displayStream.getAudioTracks(),
        ...micStream.getAudioTracks(),
      ];
      const combinedStream = new MediaStream(tracks);
      streamRef.current = combinedStream;

      // 4. 初始化 MediaRecorder
      // 优先使用 video/webm;codecs=vp9, 其次 vp8, 最后默认
      const options: MediaRecorderOptions = { mimeType: "video/webm;codecs=vp9" };
      let mediaRecorder: MediaRecorder;
      
      try {
        if (options.mimeType && MediaRecorder.isTypeSupported(options.mimeType)) {
          mediaRecorder = new MediaRecorder(combinedStream, options);
        } else if (MediaRecorder.isTypeSupported("video/webm")) {
          mediaRecorder = new MediaRecorder(combinedStream, { mimeType: "video/webm" });
        } else {
          mediaRecorder = new MediaRecorder(combinedStream);
        }
      } catch (e) {
        console.warn("MediaRecorder mimeType error, fallback to default", e);
        mediaRecorder = new MediaRecorder(combinedStream);
      }

      mediaRecorderRef.current = mediaRecorder;
      recordedChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, {
          type: "video/webm",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        document.body.appendChild(a);
        a.style.display = "none";
        a.href = url;
        // 生成更有意义的文件名
        const fileName = `excalidraw-recording-${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.webm`;
        a.download = fileName;
        a.click();
        window.URL.revokeObjectURL(url);
        
        // 停止所有轨道
        combinedStream.getTracks().forEach((track) => track.stop());
        displayStream.getTracks().forEach((track) => track.stop());
        micStream.getTracks().forEach((track) => track.stop());
        
        setIsRecording(false);
      };

      // 监听用户点击浏览器自带的“停止共享”按钮
      // 注意：只有 displayStream 的 video track 停止才算真正的停止录制
      const videoTrack = displayStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          stopRecording();
        };
      }

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Error starting screen recording:", err);
      setIsRecording(false);
    }
  };

  return { isRecording, startRecording, stopRecording };
};
