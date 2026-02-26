import React, { useEffect, useRef, useState } from "react";
import { useScreenRecorder } from "../hooks/useScreenRecorder";

export const FloatingCamera = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [position, setPosition] = useState({
    x: window.innerWidth - 170,
    y: window.innerHeight - 220, // 稍微上移一点，为下方按钮留空间
  });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  
  const { isRecording, startRecording, stopRecording } = useScreenRecorder();

  useEffect(() => {
    let stream: MediaStream | null = null;

    const startCamera = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "user",
            width: { ideal: 300 },
            height: { ideal: 300 },
          },
          audio: false,
        });

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Error accessing camera:", err);
      }
    };

    startCamera();

    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    // 只有点击摄像头区域才允许拖拽
    setIsDragging(true);
    // Calculate offset from the top-left corner of the element
    dragStartRef.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    };
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        setPosition({
          x: e.clientX - dragStartRef.current.x,
          y: e.clientY - dragStartRef.current.y,
        });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
    }

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging]);

  const handleRecordClick = (e: React.MouseEvent) => {
    e.stopPropagation(); // 防止触发拖拽
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        top: position.y,
        left: position.x,
        zIndex: 999999,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "10px",
      }}
    >
      {/* 摄像头画面 */}
      <div
        style={{
          width: "150px",
          height: "150px",
          borderRadius: "50%",
          overflow: "hidden",
          boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
          border: "3px solid white",
          cursor: isDragging ? "grabbing" : "grab",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#000",
        }}
        onMouseDown={handleMouseDown}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: "scaleX(-1)", // Mirror effect
            pointerEvents: "none",
          }}
        />
      </div>

      {/* 录制按钮 */}
      <button
        onClick={handleRecordClick}
        style={{
          padding: "8px 16px",
          borderRadius: "20px",
          border: "none",
          backgroundColor: isRecording ? "#ff4d4f" : "#1890ff",
          color: "white",
          fontWeight: "bold",
          cursor: "pointer",
          boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
          transition: "all 0.2s",
          display: "flex",
          alignItems: "center",
          gap: "6px",
          fontSize: "14px",
        }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div
          style={{
            width: "10px",
            height: "10px",
            borderRadius: isRecording ? "2px" : "50%",
            backgroundColor: "white",
          }}
        />
        {isRecording ? "停止录制" : "开始录制"}
      </button>
    </div>
  );
};
