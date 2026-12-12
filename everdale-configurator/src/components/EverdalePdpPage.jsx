import React from 'react';
import ProductPdpTemplate from './ProductPdpTemplate';

/**
 * Dedicated Product Detail Page for Everdale Vanity with Top.
 * Stages the vanity inside the Warm Architectural Spa Showroom (`Showroom_Bathroom_Modern.glb`)
 * with warm limewash, travertine, brushed brass & organic spa lighting.
 */
export default function EverdalePdpPage(props) {
  return (
    <div className="pdp-page pdp-page-everdale" data-showroom="Showroom_Bathroom_Modern">
      <ProductPdpTemplate {...props} />
    </div>
  );
}
