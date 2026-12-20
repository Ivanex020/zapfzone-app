import json,sys
d=json.load(open('/tmp/zzcat/work/search.json'))
for k in sys.argv[1:]:
    print('==',k)
    for p in d.get(k,[])[:int(30)]:
        print(' ',p.get('code'),'|',(p.get('product_name') or p.get('product_name_de') or '')[:45],'|',(p.get('brands') or '')[:20],'|',p.get('quantity'),'|',p.get('unique_scans_n'),'|','img' if p.get('image_front_url') else '-')
