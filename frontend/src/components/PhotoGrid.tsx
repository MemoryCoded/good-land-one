import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { useGalleryStore } from "../store/useGalleryStore";
import type { Photo } from "../types/photo";
import { PolaroidCard } from "./PolaroidCard";

interface PhotoGridProps {
  photos: Photo[];
  onPhotoClick: (photo: Photo) => void;
  onCollectionVisible: (title: string, date: string) => void;
}

export function PhotoGrid({
  photos,
  onPhotoClick,
  onCollectionVisible,
}: PhotoGridProps) {
  // Watches collection title when scrolling
  const observerRef = useRef<IntersectionObserver | null>(null);

  // Grabs the current URL state (used to restore your scroll position when you close View B).
  const location = useLocation();

  // 1. Grab the state from Zustand whiteboard
  const { zoomLevel, zoomIn, zoomOut } = useGalleryStore();

  // 2. Scroll Restoration (from the previous step (close B))
  useEffect(() => {
    if (location.state?.restoreScrollY !== undefined) {
      setTimeout(() => {
        window.scrollTo({
          top: location.state.restoreScrollY,
          behavior: "instant",
        });
      }, 10);
    }
  }, [location.state]);

  // NEW: Create a ref to track the time of the last zoom
  const lastZoomTime = useRef(0);

  // ... (scroll restoration effect)

  // UPDATED: The Wheel Listener with Cooldown
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        // No whole page zoom
        e.preventDefault();

        const now = Date.now();

        // COOLDOWN: Only trigger zoom if 150ms have passed since the last zoom
        if (now - lastZoomTime.current > 150) {
          if (e.deltaY < 0) zoomOut(); // Scroll up ZUS
          if (e.deltaY > 0) zoomIn(); // Scroll down

          // Record the time of this zoom action
          lastZoomTime.current = now;
        }
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in an input, textarea, or editable field
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        return;
      }

      // Ignore browser tab shortcuts
      if (e.ctrlKey || e.metaKey || e.altkey) return;
      
      
      if (e.key === "1") zoomIn();
      if (e.key === "2") zoomOut();
    }
    
    window.addEventListener("wheel", handleWheel, { passive: false });
    window.addEventListener("keydown", handleKeyDown);

    return () => {
       window.removeEventListener("wheel", handleWheel);
       window.removeEventListener("keydown", handleKeyDown);
    };
  }, [zoomIn, zoomOut]);

  // 4. Group photos and Observer (Same as before)
  const groupedPhotos = photos.reduce(
    (acc, photo) => {
      if (!acc[photo.collection_id]) acc[photo.collection_id] = [];
      acc[photo.collection_id].push(photo);
      return acc;
    },
    {} as Record<number, Photo[]>,
  );

  // Observes collection-title
  useEffect(() => {
    observerRef.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const title =
              entry.target.getAttribute("data-title") || "Virtual Gallery";
            const date = entry.target.getAttribute("data-date") || "Oct 2026";
            onCollectionVisible(title, date);
          }
        });
      },
      // Photos take up top 10 percent/ name change
      { rootMargin: "0px 0px -90% 0px" },
    );
    const sections = document.querySelectorAll(".collection-section");
    sections.forEach((section) => observerRef.current?.observe(section));
    return () => observerRef.current?.disconnect();
  }, [photos, onCollectionVisible]);

  // 5. Dynamic Tailwind Classes based on zoomLevel
  const gridCols = {
    1: "grid-cols-1",
    2: "grid-cols-1 sm:grid-cols-2",
    3: "grid-cols-2 sm:grid-cols-3",
    4: "grid-cols-2 sm:grid-cols-3 md:grid-cols-4",
    5: "grid-cols-3 sm:grid-cols-4 md:grid-cols-5",
  }[zoomLevel];

  // Create a mapping of collection_id to its display order (1, 2, 3...)
  const collectionOrderMap: Record<number, number> = {};
  let currentOrder = 1;
  Object.keys(groupedPhotos).forEach((id) => {
    collectionOrderMap[Number(id)] = currentOrder++;
  });

  return (
    <div className="max-w-7xl mx-auto pb-24">
      {Object.entries(groupedPhotos).map(([collectionId, collectionPhotos]) => {
        const firstPhoto = collectionPhotos[0];
        const rawDate = firstPhoto.date_taken || firstPhoto.uploaded_at;
        const formattedDate = new Date(rawDate).toLocaleDateString("en-US", {
          month: "short",
          year: "numeric",
        });
        const collectionName =
          firstPhoto.collection_name || `Collection ${collectionId}`;

        return (
          <div
            key={collectionId}
            className="collection-section px-4 sm:px-8 pt-12 pb-4"
            data-title={`Exhibition | ${collectionName}`}
            data-date={formattedDate}
          >
            {/* 6. The Framer Motion Grid */}
            <motion.div layout className={`grid ${gridCols} gap-4 items-start`}>
              {collectionPhotos.map((photo) => (
                <motion.div
                  layout
                  key={photo.id}
                  onClick={() => onPhotoClick(photo)}
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  className="cursor-pointer"
                >
                  {/* NEW: Inner div for the hover pop */}
                  <div
                    className="transition-all duration-300 ease-out hover:-translate-y-0.5
                                  hover:shadow-lg hover:shadow-gray/50"
                  >
                    <PolaroidCard
                      photo={{
                        ...photo,

                        //Override the sort order with display order
                        collection_sort_order:
                          collectionOrderMap[photo.collection_id],
                      }}
                    />
                  </div>
                </motion.div>
              ))}
            </motion.div>
          </div>
        );
      })}
    </div>
  );
}
